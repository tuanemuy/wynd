/**
 * Prints the SQL that replaces the locations of the search with those of a CSV,
 * `kind,label,reading,lat,lng` in UTF-8. Load it with
 * `pnpm db:execute:<stage> --file=<the SQL>`.
 *
 * Usage: node scripts/locations.ts <data.csv> > locations.sql
 */
import { readFileSync } from "node:fs";
import { locationStatements } from "@repo/core/adapters/d1/locationData";

const file = process.argv[2];
if (file === undefined) {
  console.error("usage: node scripts/locations.ts <data.csv>");
  process.exit(1);
}
console.log(`${locationStatements(readFileSync(file, "utf8")).join(";\n")};`);
