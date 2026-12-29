/**
 * Prints the SQL that replaces the addresses that a store is located by with
 * those of a CSV, `address,lat,lng` in UTF-8. Load it with
 * `pnpm db:execute:<stage> --file=<the SQL>`.
 *
 * Usage: node scripts/addresses.ts <data.csv> > addresses.sql
 */
import { readFileSync } from "node:fs";
import { addressStatements } from "@repo/core/adapters/d1/addressData";

const file = process.argv[2];
if (file === undefined) {
  console.error("usage: node scripts/addresses.ts <data.csv>");
  process.exit(1);
}
console.log(`${addressStatements(readFileSync(file, "utf8")).join(";\n")};`);
