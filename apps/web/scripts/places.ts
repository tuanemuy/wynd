/**
 * Prints the SQL that replaces the places that a save by URL looks up with
 * those of a file, a JSON object on each line. Load it with
 * `pnpm db:execute:<stage> --file=<the SQL>`.
 *
 * Usage: node scripts/places.ts <data.jsonl> > places.sql
 */
import { readFileSync } from "node:fs";
import { placeStatements } from "@repo/core/adapters/d1/placeData";

const file = process.argv[2];
if (file === undefined) {
  console.error("usage: node scripts/places.ts <data.jsonl>");
  process.exit(1);
}
console.log(`${placeStatements(readFileSync(file, "utf8")).join(";\n")};`);
