import type {
  D1Database,
  D1PreparedStatement,
} from "@cloudflare/workers-types";
import { isSystemError } from "@repo/core/application/errors";
import { getTableColumns } from "drizzle-orm";
import {
  getTableConfig,
  type SQLiteColumn,
  type SQLiteTable,
} from "drizzle-orm/sqlite-core";
import { drizzle, type SqliteRemoteDatabase } from "drizzle-orm/sqlite-proxy";
import { databaseError, dataIntegrityError } from "./errors";
import { uowGuard } from "./schema";

type Cell = string | number | null;
type Row = readonly Cell[];
type Statement = Readonly<{ sql: string; params: readonly Cell[] }>;
type Query = Readonly<{ kind: "query" }> &
  Statement & { rows: readonly Row[] | null };

type Table = Readonly<{
  name: string;
  columns: readonly SQLiteColumn[];
  key: readonly SQLiteColumn[];
}>;

/** The last write of each key. `null` deletes the row. */
type Writes = Readonly<{
  kind: "writes";
  tables: Map<Table, Map<string, Readonly<{ key: Row; row: Row | null }>>>;
}>;

/** Lookups of the same columns of a table, by primary key. */
type Lookups = Readonly<{
  table: Table;
  columns: readonly SQLiteColumn[];
  found: Map<string, Promise<Row | null>>;
  /** What the database held. */
  seen: { key: Row; row: Row | null }[];
}>;

type LookupBatch = Readonly<{
  keys: Row[];
  rows: Promise<ReadonlyMap<string, Row>>;
}>;

type SelectOnly = Pick<SqliteRemoteDatabase, "select">;

// D1 refuses a value over 2 MB. A UTF-16 unit takes 3 bytes in UTF-8 at most.
const MAX_JSON_LENGTH = 500_000;

const GUARD_NAME = getTableConfig(uowGuard).name;
const GUARD = quote(GUARD_NAME);
const FAIL = `INSERT INTO ${GUARD} SELECT NULL, 1`;
const UNDO: Statement = {
  sql: `INSERT INTO ${GUARD} VALUES (1, NULL)`,
  params: [],
};

function quote(name: string): string {
  return `"${name}"`;
}

const names = (columns: readonly SQLiteColumn[]) =>
  columns.map((column) => quote(column.name)).join(", ");

/**
 * A `FROM` item with one row per given row. It takes the data as JSON, because
 * a statement has at most 100 parameters. `item.value` is the row, and
 * `part.column1 + item.key` its position.
 */
function jsonRows(rows: readonly Row[]): Statement {
  const parts: { offset: number; items: string[]; length: number }[] = [
    { offset: 0, items: [], length: 0 },
  ];
  rows.forEach((row, offset) => {
    const item = JSON.stringify(row);
    let part = parts[parts.length - 1];
    if (
      part === undefined ||
      (part.items.length > 0 && part.length + item.length > MAX_JSON_LENGTH)
    ) {
      part = { offset, items: [], length: 0 };
      parts.push(part);
    }
    part.items.push(item);
    part.length += item.length + 1;
  });
  return {
    sql: `(VALUES ${parts.map(() => "(?, ?)").join(", ")}) AS part, json_each(part.column2) AS item`,
    params: parts.flatMap((part) => [part.offset, `[${part.items.join(",")}]`]),
  };
}

/** Reads the columns back from an item of `jsonRows`. */
const fields = (columns: readonly SQLiteColumn[]) =>
  columns
    .map((column, i) =>
      // JSON writes 35.0 as 35, which would make SQL arithmetic integral.
      column.getSQLType() === "real"
        ? `CAST(item.value->>${i} AS REAL)`
        : `item.value->>${i}`,
    )
    .join(", ");

function encode(column: SQLiteColumn, value: unknown): Cell {
  if (value === null || value === undefined) return null;
  const encoded = column.mapToDriverValue(value) as Cell;
  // SQLite would store a lone surrogate as invalid UTF-8, which reads back as a
  // different string and so never passes the comparison at commit.
  return typeof encoded === "string"
    ? encoded.replace(/\p{Cs}/gu, "\uFFFD")
    : encoded;
}

function decodeCell(column: SQLiteColumn, cell: Cell): unknown {
  if (cell === null) return null;
  try {
    return column.mapFromDriverValue(cell);
  } catch (error) {
    throw undecodable(error);
  }
}

const undecodable = (error: unknown) =>
  dataIntegrityError("A stored value is not valid JSON", error);

/**
 * One attempt at a unit of work. D1 has no interactive transaction, only an
 * atomic `batch`, so a scope validates at commit:
 *
 * - Writes stay in memory. A query sees them through CTEs that shadow the
 *   written tables.
 * - Queries and writes are logged in order, a query at the place where it was
 *   sent. The commit replays the log in one batch: it repeats each query on the
 *   tables, which by then have the writes that came before it, and compares the
 *   rows. If they all hold, the scope has the result it would have had running
 *   alone at that moment.
 *
 * The log therefore holds each write and each result once. What a query was
 * given of the earlier writes is not kept, since that grows with their square.
 *
 * A query of several rows needs an `ORDER BY` that leaves no ties when their
 * order matters. Without `ORDER BY` the rows are compared as a set.
 */
export class Scope {
  private readonly tables = new Map<SQLiteTable, Table>();
  private readonly written: Writes = { kind: "writes", tables: new Map() };
  private readonly log: (Query | Writes)[] = [];
  private readonly lookups = new Map<string, Lookups>();
  private readonly batches = new Map<Lookups, LookupBatch>();
  private readonly turns = new Map<string, Promise<unknown>>();
  private readonly selectOnly: SelectOnly;
  private pendingCalls = 0;
  private statementsRead = 0;
  private open = true;

  constructor(private readonly d1: D1Database) {
    this.selectOnly = drizzle(async (sql, params, method) => {
      const rows = await this.query(sql, params as Cell[]);
      return { rows: (method === "get" ? rows[0] : rows) as unknown[] };
    });
  }

  /**
   * Finds a row by its primary key. Prefer it to `read`: lookups made at once
   * are one query, and the earlier writes of the scope cost it nothing. Ask
   * only for the columns that matter, because a change of another one is then
   * no contention. The default is all of them.
   */
  async lookup<
    T extends SQLiteTable,
    K extends keyof T["$inferSelect"] & string = keyof T["$inferSelect"] &
      string,
  >(
    table: T,
    key: Partial<T["$inferInsert"]>,
    columns = Object.keys(getTableColumns(table)) as unknown as readonly K[],
  ): Promise<Pick<T["$inferSelect"], K> | undefined> {
    this.assertOpen();
    const info = this.tableOf(table);
    const keyCells = keyOf(info, cellsOf(table, key));
    const keyId = JSON.stringify(keyCells);
    const properties = getTableColumns(table) as Record<string, SQLiteColumn>;
    const selected = columns.map((each) => properties[each] as SQLiteColumn);

    const decode = (row: Row | null) => {
      if (row === null) return undefined;
      const entries = selected.map((column, i) => {
        const cell = row[i] ?? null;
        return [columns[i], decodeCell(column, cell)];
      });
      return Object.fromEntries(entries) as Pick<T["$inferSelect"], K>;
    };

    const own = this.written.tables.get(info)?.get(keyId)?.row;
    if (own !== undefined) {
      return decode(
        own && selected.map((each) => own[info.columns.indexOf(each)] ?? null),
      );
    }

    const groupId = JSON.stringify([info.name, columns]);
    const group: Lookups = this.lookups.get(groupId) ?? {
      table: info,
      columns: selected,
      found: new Map(),
      seen: [],
    };
    this.lookups.set(groupId, group);
    const found =
      group.found.get(keyId) ?? this.pending(this.find(group, keyCells, keyId));
    group.found.set(keyId, found);
    return decode(await found);
  }

  /** Runs a query built with Drizzle, on top of the writes of this scope. */
  async read<T>(query: (db: SelectOnly) => Promise<T>): Promise<T> {
    this.assertOpen();
    try {
      return await this.pending(query(this.selectOnly));
    } catch (error) {
      // Drizzle wraps what the driver throws, with the parameters in the message.
      const { cause } = error as { cause?: unknown };
      if (isSystemError(cause)) throw cause;
      throw (error as Error).name === "SyntaxError"
        ? undecodable(error)
        : error;
    }
  }

  /**
   * Runs works of the same name one after another, in the order of the calls. A
   * method that reads and then decides what to write needs it: another write in
   * between would make the decision wrong, and the commit can't tell. The name
   * covers everything the decision rests on.
   */
  async inTurn<T>(name: string, work: () => Promise<T>): Promise<T> {
    this.assertOpen();
    const previous = this.turns.get(name);
    // The first starts right away, so that its lookups join those made with it.
    const turn = previous ? previous.then(work, work) : work();
    this.turns.set(name, turn);
    return this.pending(turn);
  }

  /** Inserts the row, or replaces the one with the same primary key. */
  put<T extends SQLiteTable>(table: T, value: T["$inferInsert"]): void {
    this.assertOpen();
    const info = this.tableOf(table);
    const cells = cellsOf(table, value);
    const row = info.columns.map((column) => cells.get(column.name) ?? null);
    this.write(info, keyOf(info, cells), row);
  }

  /** Deletes the row with the given primary key. */
  remove<T extends SQLiteTable>(
    table: T,
    key: Partial<T["$inferInsert"]>,
  ): void {
    this.assertOpen();
    const info = this.tableOf(table);
    this.write(info, keyOf(info, cellsOf(table, key)), null);
  }

  /** Returns `false`, having written nothing, when a read no longer holds. */
  async commit(): Promise<boolean> {
    if (this.pendingCalls > 0) {
      throw new Error("A unit of work returned before its calls had finished");
    }
    this.end();
    const writes = this.log.some((entry) => entry.kind === "writes");
    if (!writes && this.isOneRead()) return true;
    return (await this.replay(this.log)) === "done";
  }

  /** Closes the scope without writing. Returns whether the reads still hold. */
  async rollback(): Promise<boolean> {
    this.end();
    if (this.isOneRead()) return true;
    // A query that came after a write can only be repeated after that write, so
    // the log is replayed here too, up to the last query, and then undone.
    const last = this.log.map((entry) => entry.kind).lastIndexOf("query");
    const result = await this.replay(this.log.slice(0, last + 1), [UNDO]);
    // A write that breaks a constraint ends the replay as `UNDO` does. It is a
    // fault of the scope, and must not hide what the scope threw.
    return result !== "changed";
  }

  /** One read is one statement, so it was consistent by itself. */
  private isOneRead(): boolean {
    return this.statementsRead <= 1;
  }

  private end(): void {
    this.assertOpen();
    this.open = false;
  }

  private async replay(
    log: readonly (Query | Writes)[],
    last: readonly Statement[] = [],
  ): Promise<"done" | "changed" | "refused"> {
    const statements = [
      // A lookup asks the database only for a key the scope has not written, so
      // it holds before all writes.
      ...[...this.lookups.values()].flatMap(validateLookups),
      { sql: "PRAGMA defer_foreign_keys = ON", params: [] },
      ...log.flatMap((entry) =>
        entry.kind === "query" ? validateQuery(entry) : flush(entry),
      ),
      ...last,
    ];
    try {
      await this.d1.batch(statements.map((each) => this.prepare(each)));
      return "done";
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.includes(`${GUARD_NAME}.holds`)) return "changed";
      if (last.length > 0 && message.includes("constraint failed")) {
        return "refused";
      }
      throw databaseError("Failed to validate or write", error);
    }
  }

  private async pending<T>(call: Promise<T>): Promise<T> {
    this.pendingCalls += 1;
    try {
      return await call;
    } finally {
      this.pendingCalls -= 1;
    }
  }

  private async execute(statement: Statement): Promise<readonly Row[]> {
    this.statementsRead += 1;
    try {
      return await this.prepare(statement).raw<Row>();
    } catch (error) {
      throw databaseError("Failed to read", error);
    }
  }

  private async query(sql: string, params: readonly Cell[]) {
    const shadows = this.shadows(sql);
    // Logged before the answer, because a write made meanwhile is not in it.
    const entry: Query = { kind: "query", sql, params, rows: null };
    this.log.push(entry);
    const rows = await this.execute({
      sql: `${shadows.sql}${sql}`,
      params: [...shadows.params, ...params],
    });
    entry.rows = rows;
    return rows;
  }

  /** Joins the lookups that are made at the same time into one query. */
  private async find(
    group: Lookups,
    key: Row,
    keyId: string,
  ): Promise<Row | null> {
    let batch = this.batches.get(group);
    if (!batch) {
      const keys: Row[] = [];
      const rows = Promise.resolve().then(() => {
        this.batches.delete(group);
        return this.findAll(group, keys);
      });
      batch = { keys, rows };
      this.batches.set(group, batch);
    }
    batch.keys.push(key);
    const row = (await batch.rows).get(keyId) ?? null;
    group.seen.push({ key, row });
    return row;
  }

  private async findAll(
    { table, columns }: Lookups,
    keys: readonly Row[],
  ): Promise<ReadonlyMap<string, Row>> {
    const { name, key } = table;
    const wanted = jsonRows(keys);
    const rows = await this.execute({
      sql: `SELECT ${names([...key, ...columns])} FROM ${quote(name)} WHERE (${names(key)}) IN (SELECT ${fields(key)} FROM ${wanted.sql})`,
      params: wanted.params,
    });
    return new Map(
      rows.map((row) => [
        JSON.stringify(row.slice(0, key.length)),
        row.slice(key.length),
      ]),
    );
  }

  /** The CTEs that put the writes of this scope in front of the tables. */
  private shadows(sql: string): Statement {
    const ctes: string[] = [];
    const params: Cell[] = [];
    for (const [{ name, columns, key }, rows] of this.written.tables) {
      if (!sql.includes(quote(name))) continue;
      const written = [...rows.values()];
      const keys = jsonRows(written.map((each) => each.key));
      const added = jsonRows(written.flatMap(({ row }) => (row ? [row] : [])));
      ctes.push(
        `${quote(name)}(${names(columns)}) AS (` +
          `SELECT ${names(columns)} FROM main.${quote(name)} WHERE (${names(key)}) NOT IN (SELECT ${fields(key)} FROM ${keys.sql})` +
          ` UNION ALL SELECT ${fields(columns)} FROM ${added.sql})`,
      );
      params.push(...keys.params, ...added.params);
    }
    return { sql: ctes.length > 0 ? `WITH ${ctes.join(", ")} ` : "", params };
  }

  private tableOf(table: SQLiteTable): Table {
    const existing = this.tables.get(table);
    if (existing) return existing;
    const { name, columns, primaryKeys } = getTableConfig(table);
    const created: Table = {
      name,
      columns,
      key:
        primaryKeys[0]?.columns ?? columns.filter((column) => column.primary),
    };
    this.tables.set(table, created);
    return created;
  }

  private write(table: Table, key: Row, row: Row | null): void {
    let latest = this.log[this.log.length - 1];
    if (latest?.kind !== "writes") {
      latest = { kind: "writes", tables: new Map() };
      this.log.push(latest);
    }
    for (const { tables } of [this.written, latest]) {
      const rows = tables.get(table) ?? new Map();
      tables.set(table, rows);
      rows.set(JSON.stringify(key), { key, row });
    }
  }

  private prepare({ sql, params }: Statement): D1PreparedStatement {
    return this.d1.prepare(sql).bind(...params);
  }

  private assertOpen(): void {
    if (!this.open) throw new Error("The unit of work has already ended");
  }
}

function cellsOf(
  table: SQLiteTable,
  value: Readonly<Record<string, unknown>>,
): ReadonlyMap<string, Cell> {
  return new Map(
    Object.entries(getTableColumns(table)).map(([property, column]) => [
      column.name,
      encode(column, value[property]),
    ]),
  );
}

function keyOf({ name, key }: Table, cells: ReadonlyMap<string, Cell>): Row {
  const row = key.map((column) => cells.get(column.name) ?? null);
  if (row.includes(null)) {
    throw new Error(`The primary key of ${name} is incomplete`);
  }
  return row;
}

/** Violates the guard table unless every key still has the row that was seen. */
function validateLookups({ table, columns, seen }: Lookups): Statement[] {
  if (seen.length === 0) return [];
  const { name, key } = table;
  const expected = jsonRows(
    seen.map((each) => [...each.key, each.row ? 1 : 0, ...(each.row ?? [])]),
  );
  const cell = (i: number) => `item.value->>${i}`;
  const matches = key.map(
    (column, i) => `actual.${names([column])} = ${cell(i)}`,
  );
  const differs = [
    `(actual.${names(key.slice(0, 1))} IS NOT NULL) <> ${cell(key.length)}`,
    ...columns.map(
      (column, i) =>
        `actual.${names([column])} IS NOT ${cell(key.length + 1 + i)}`,
    ),
  ];
  return [
    {
      sql: `${FAIL} FROM ${expected.sql} LEFT JOIN ${quote(name)} AS actual ON ${matches.join(" AND ")} WHERE ${differs.join(" OR ")}`,
      params: expected.params,
    },
  ];
}

/** Violates the guard table unless the query still returns the same rows. */
function validateQuery({ sql, params, rows }: Query): Statement[] {
  // It failed, or `work` threw without waiting for it.
  if (rows === null) return [];
  const [first] = rows;
  if (first === undefined) {
    return [{ sql: `${FAIL} WHERE EXISTS (${sql})`, params }];
  }
  const columns = first.map((_, i) => `c${i}`);
  const list = columns.join(", ");
  // Drizzle writes keywords in lower case and quotes every name.
  const order = sql.includes(" order by ") ? "" : `ORDER BY ${list}`;
  const expected = jsonRows(rows);
  const values = columns.map((_, i) => `item.value->>${i}`).join(", ");
  const same = columns.map((c) => `actual.${c} IS expected.${c}`).join(" AND ");
  return [
    {
      sql:
        `INSERT INTO ${GUARD} WITH source(${list}) AS (${sql}), ` +
        `actual(position, ${list}) AS (SELECT row_number() OVER (${order}), * FROM source), ` +
        `given(at, ${list}) AS (SELECT part.column1 + item.key, ${values} FROM ${expected.sql}), ` +
        `expected(position, ${list}) AS (SELECT row_number() OVER (${order || "ORDER BY at"}), ${list} FROM given) ` +
        "SELECT NULL, 1 WHERE (SELECT count(*) FROM source) <> ? OR EXISTS (" +
        `SELECT 1 FROM expected JOIN actual USING (position) WHERE NOT (${same}))`,
      params: [...params, ...expected.params, rows.length],
    },
  ];
}

function flush({ tables }: Writes): Statement[] {
  // Every delete goes before every insert, so that a unique value can move from
  // one row to another.
  const deletes = [...tables].map(([{ name, key }, rows]) => {
    const keys = jsonRows([...rows.values()].map((each) => each.key));
    return {
      sql: `DELETE FROM ${quote(name)} WHERE (${names(key)}) IN (SELECT ${fields(key)} FROM ${keys.sql})`,
      params: keys.params,
    };
  });
  const inserts = [...tables].map(([{ name, columns }, rows]) => {
    const added = jsonRows(
      [...rows.values()].flatMap(({ row }) => (row ? [row] : [])),
    );
    return {
      sql: `INSERT INTO ${quote(name)} (${names(columns)}) SELECT ${fields(columns)} FROM ${added.sql}`,
      params: added.params,
    };
  });
  return [...deletes, ...inserts];
}
