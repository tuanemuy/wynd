// D1 takes statements of up to 100 kB.
const MAX_STATEMENT_BYTES = 90_000;

const encoder = new TextEncoder();

export const quoted = (text: string) => `'${text.replaceAll("'", "''")}'`;

/**
 * The SQL that replaces all rows of a table. It is made row by row, because the
 * data of a country does not fit into memory. Each row is the text of its
 * values.
 */
export function* replaceStatements(
  table: string,
  columns: readonly string[],
  rows: Iterable<string>,
): Generator<string> {
  yield `DELETE FROM ${table}`;
  const start = `INSERT INTO ${table} (${columns.join(", ")}) VALUES\n`;
  let portion: string[] = [];
  let bytes = 0;
  for (const row of rows) {
    const size = encoder.encode(row).length + 2;
    if (portion.length > 0 && bytes + size > MAX_STATEMENT_BYTES) {
      yield start + portion.join(",\n");
      portion = [];
      bytes = 0;
    }
    portion.push(row);
    bytes += size;
  }
  if (portion.length > 0) yield start + portion.join(",\n");
}

/** The lines after the header, with their numbers. Empty lines are left out. */
export function* linesAfter(
  header: string | null,
  lines: Iterable<string>,
): Generator<readonly [number, string]> {
  let number = 0;
  for (const line of lines) {
    number += 1;
    if (number === 1 && header !== null) {
      if (line !== header) throw new Error(`The first line must be ${header}`);
    } else if (line.trim() !== "") {
      yield [number, line];
    }
  }
  if (number === 0 && header !== null) {
    throw new Error(`The first line must be ${header}`);
  }
}
