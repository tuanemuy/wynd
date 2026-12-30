/**
 * Prints the SQL that replaces the addresses, the locations or the places of
 * the database with those of a file. docs/runtime_cloudflare.md tells how to
 * make the file and how to load the SQL.
 *
 * Usage: node scripts/dataSql.ts <addresses|locations|places> <file>
 */
import { closeSync, openSync, readSync } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { addressStatements } from "@repo/core/adapters/d1/addressData";
import { locationStatements } from "@repo/core/adapters/d1/locationData";
import { placeStatements } from "@repo/core/adapters/d1/placeData";

const STATEMENTS = new Map([
  ["addresses", addressStatements],
  ["locations", locationStatements],
  ["places", placeStatements],
]);

/** The file of a country is larger than a string can be. */
function* linesOf(file: string): Generator<string> {
  const descriptor = openSync(file, "r");
  const chunk = Buffer.alloc(1 << 20);
  const decoder = new TextDecoder();
  let rest = "";
  try {
    for (;;) {
      const size = readSync(descriptor, chunk);
      if (size === 0) break;
      rest += decoder.decode(chunk.subarray(0, size), { stream: true });
      const lines = rest.split(/\r?\n/);
      rest = lines.pop() ?? "";
      yield* lines;
    }
  } finally {
    closeSync(descriptor);
  }
  if (rest !== "") yield rest;
}

function* sqlOf(statements: Iterable<string>): Generator<string> {
  let count = 0;
  for (const statement of statements) {
    yield `${statement};\n`;
    count += 1;
  }
  // Loading it would only empty the table.
  if (count < 2) throw new Error("The file has no data");
}

const [name = "", file] = process.argv.slice(2);
const toStatements = STATEMENTS.get(name);
if (!toStatements || file === undefined) {
  console.error(
    `usage: node scripts/dataSql.ts <${[...STATEMENTS.keys()].join("|")}> <file>`,
  );
  process.exit(1);
}
await pipeline(
  Readable.from(sqlOf(toStatements(linesOf(file)))),
  process.stdout,
);
