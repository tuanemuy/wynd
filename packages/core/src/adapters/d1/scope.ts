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
import { databaseError } from "./errors";
import { uowGuard } from "./schema";

type Cell = string | number | null;
type Row = readonly Cell[];
type Statement = Readonly<{ sql: string; params: readonly Cell[] }>;
type Read = Statement & Readonly<{ rows: readonly Row[] }>;

type TableWrites = Readonly<{
  name: string;
  columns: readonly SQLiteColumn[];
  key: readonly SQLiteColumn[];
  /** The last write of each key. `null` deletes the row. */
  rows: Map<string, Readonly<{ key: Row; row: Row | null }>>;
}>;

type SelectOnly = Pick<SqliteRemoteDatabase, "select">;

// D1 refuses a value over 2 MB. A UTF-16 unit takes 3 bytes in UTF-8 at most.
const MAX_JSON_LENGTH = 500_000;

const GUARD = quote(getTableConfig(uowGuard).name);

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

/**
 * One attempt at a unit of work. D1 has no interactive transaction, only an
 * atomic `batch`, so a scope validates at commit:
 *
 * - Writes stay in memory. A read sees them through CTEs that shadow the
 *   written tables.
 * - Every read is recorded. The commit repeats all of them and compares the
 *   rows before it writes, in one batch. If they still hold, the scope has the
 *   result it would have had running alone at that moment.
 *
 * A read of several rows needs an `ORDER BY` that leaves no ties when their
 * order matters. Without `ORDER BY` the rows are compared as a set.
 */
export class Scope {
  private readonly writes = new Map<SQLiteTable, TableWrites>();
  private readonly reads: Read[] = [];
  private readonly selectOnly: SelectOnly;
  private pendingReads = 0;
  private open = true;

  constructor(private readonly d1: D1Database) {
    this.selectOnly = drizzle(async (sql, params, method) => {
      const rows = await this.execute(sql, params as Cell[]);
      return { rows: (method === "get" ? rows[0] : rows) as unknown[] };
    });
  }

  /** Runs a query built with Drizzle, on top of the writes of this scope. */
  async read<T>(query: (db: SelectOnly) => Promise<T>): Promise<T> {
    this.assertOpen();
    this.pendingReads += 1;
    try {
      return await query(this.selectOnly);
    } catch (error) {
      // Drizzle wraps what the driver throws, with the parameters in the message.
      const { cause } = error as { cause?: unknown };
      throw isSystemError(cause) ? cause : error;
    } finally {
      this.pendingReads -= 1;
    }
  }

  /** Inserts the row, or replaces the one with the same primary key. */
  put<T extends SQLiteTable>(table: T, value: T["$inferInsert"]): void {
    const writes = this.writesOf(table);
    const cells = this.cellsOf(table, value);
    const row = writes.columns.map((column) => cells.get(column.name) ?? null);
    this.write(writes, cells, row);
  }

  /** Deletes the row with the given primary key. */
  remove<T extends SQLiteTable>(
    table: T,
    key: Partial<T["$inferInsert"]>,
  ): void {
    this.write(this.writesOf(table), this.cellsOf(table, key), null);
  }

  /** Returns `false`, having written nothing, when a read no longer holds. */
  async commit(): Promise<boolean> {
    if (this.pendingReads > 0) {
      throw new Error("A unit of work returned before its calls had finished");
    }
    return this.close([...this.writes.values()]);
  }

  /** Closes the scope without writing. Returns whether the reads still hold. */
  async rollback(): Promise<boolean> {
    return this.close([]);
  }

  private async close(writes: readonly TableWrites[]): Promise<boolean> {
    this.assertOpen();
    this.open = false;
    // One read is one statement, so it was consistent by itself.
    if (writes.length === 0 && this.reads.length <= 1) return true;
    const statements = [...this.reads.map(validation), ...flush(writes)];
    try {
      await this.d1.batch(statements.map((each) => this.prepare(each)));
      return true;
    } catch (error) {
      if (error instanceof Error && error.message.includes("_uow_guard.ok")) {
        return false;
      }
      throw databaseError("Failed to commit", error);
    }
  }

  private async execute(sql: string, params: readonly Cell[]) {
    const statement = this.shadowed(sql, params);
    const rows = await this.prepare(statement)
      .raw<Row>()
      .catch((error: unknown) => {
        throw databaseError("Failed to read", error);
      });
    this.reads.push({ ...statement, rows });
    return rows;
  }

  private shadowed(sql: string, params: readonly Cell[]): Statement {
    const ctes: string[] = [];
    const cteParams: Cell[] = [];
    for (const { name, columns, key, rows } of this.writes.values()) {
      if (!sql.includes(quote(name))) continue;
      const written = [...rows.values()];
      const keys = jsonRows(written.map((each) => each.key));
      const added = jsonRows(written.flatMap(({ row }) => (row ? [row] : [])));
      ctes.push(
        `${quote(name)}(${names(columns)}) AS (` +
          `SELECT ${names(columns)} FROM main.${quote(name)} WHERE (${names(key)}) NOT IN (SELECT ${fields(key)} FROM ${keys.sql})` +
          ` UNION ALL SELECT ${fields(columns)} FROM ${added.sql})`,
      );
      cteParams.push(...keys.params, ...added.params);
    }
    return ctes.length === 0
      ? { sql, params }
      : {
          sql: `WITH ${ctes.join(", ")} ${sql}`,
          params: [...cteParams, ...params],
        };
  }

  private writesOf(table: SQLiteTable): TableWrites {
    this.assertOpen();
    const existing = this.writes.get(table);
    if (existing) return existing;
    const { name, columns, primaryKeys } = getTableConfig(table);
    const created: TableWrites = {
      name,
      columns,
      key:
        primaryKeys[0]?.columns ?? columns.filter((column) => column.primary),
      rows: new Map(),
    };
    this.writes.set(table, created);
    return created;
  }

  private cellsOf(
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

  private write(
    writes: TableWrites,
    cells: ReadonlyMap<string, Cell>,
    row: Row | null,
  ): void {
    const key = writes.key.map((column) => cells.get(column.name) ?? null);
    if (key.includes(null)) {
      throw new Error(`The primary key of ${writes.name} is incomplete`);
    }
    writes.rows.set(JSON.stringify(key), { key, row });
  }

  private prepare({ sql, params }: Statement): D1PreparedStatement {
    return this.d1.prepare(sql).bind(...params);
  }

  private assertOpen(): void {
    if (!this.open) throw new Error("The unit of work has already ended");
  }
}

/** Violates the guard table unless the read still returns the same rows. */
function validation({ sql, params, rows }: Read): Statement {
  const [first] = rows;
  if (first === undefined) {
    return {
      sql: `INSERT INTO ${GUARD} SELECT NULL WHERE EXISTS (${sql})`,
      params,
    };
  }
  const columns = first.map((_, i) => `c${i}`);
  const list = columns.join(", ");
  // Drizzle writes keywords in lower case and quotes every name.
  const order = sql.includes(" order by ") ? "" : `ORDER BY ${list}`;
  const expected = jsonRows(rows);
  const values = columns.map((_, i) => `item.value->>${i}`).join(", ");
  const same = columns.map((c) => `actual.${c} IS expected.${c}`).join(" AND ");
  return {
    sql:
      `INSERT INTO ${GUARD} WITH source(${list}) AS (${sql}), ` +
      `actual(position, ${list}) AS (SELECT row_number() OVER (${order}), * FROM source), ` +
      `given(at, ${list}) AS (SELECT part.column1 + item.key, ${values} FROM ${expected.sql}), ` +
      `expected(position, ${list}) AS (SELECT row_number() OVER (${order || "ORDER BY at"}), ${list} FROM given) ` +
      "SELECT NULL WHERE (SELECT count(*) FROM source) <> ? OR EXISTS (" +
      `SELECT 1 FROM expected JOIN actual USING (position) WHERE NOT (${same}))`,
    params: [...params, ...expected.params, rows.length],
  };
}

function flush(writes: readonly TableWrites[]): Statement[] {
  if (writes.length === 0) return [];
  // Every delete goes before every insert, so that a unique value can move from
  // one row to another.
  const deletes = writes.map(({ name, key, rows }) => {
    const keys = jsonRows([...rows.values()].map((each) => each.key));
    return {
      sql: `DELETE FROM ${quote(name)} WHERE (${names(key)}) IN (SELECT ${fields(key)} FROM ${keys.sql})`,
      params: keys.params,
    };
  });
  const inserts = writes.map(({ name, columns, rows }) => {
    const added = jsonRows(
      [...rows.values()].flatMap(({ row }) => (row ? [row] : [])),
    );
    return {
      sql: `INSERT INTO ${quote(name)} (${names(columns)}) SELECT ${fields(columns)} FROM ${added.sql}`,
      params: added.params,
    };
  });
  return [
    { sql: "PRAGMA defer_foreign_keys = ON", params: [] },
    ...deletes,
    ...inserts,
  ];
}
