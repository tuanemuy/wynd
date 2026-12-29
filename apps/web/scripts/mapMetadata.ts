/**
 * Prints the metadata of a map archive with the credit that the app shows on
 * the map and on the preview images. docs/runtime_cloudflare.md tells when.
 *
 * Usage: node scripts/mapMetadata.ts <file of `pmtiles show --metadata`>
 */
import { readFileSync } from "node:fs";

const CREDIT = [
  '<a href="https://protomaps.com">Protomaps</a>',
  '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>,',
  // The stores, addresses and locations have no other place for their credit.
  '<a href="/licenses.txt">Overture Mapsほか</a>',
].join(" ");

const [file] = process.argv.slice(2);
if (file === undefined) {
  console.error("usage: node scripts/mapMetadata.ts <metadata.json>");
  process.exit(1);
}
const metadata: unknown = JSON.parse(readFileSync(file, "utf8"));
if (typeof metadata !== "object" || metadata === null) {
  throw new Error("The file is no metadata of a map archive");
}
console.log(JSON.stringify({ ...metadata, attribution: CREDIT }));
