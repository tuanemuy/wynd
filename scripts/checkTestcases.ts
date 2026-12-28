import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { compare, specIds, testIds } from "./testcaseIds.ts";

/**
 * Matches the ids in `spec/testcases` with the names of the tests. Takes the
 * start of the ids to check, such as `TC-ports-clock`; without one, all of them.
 */
const root = path.join(import.meta.dirname, "..");

const read = (patterns: string[]) =>
  globSync(patterns, {
    cwd: root,
    exclude: (name) => /(^|\/)(node_modules|dist|\.[^/]+)$/.test(name),
  })
    .sort()
    .map((file) => readFileSync(path.join(root, file), "utf8"));

const spec = read(["spec/testcases/**/*.md"]).flatMap(specIds);
const tests = read([
  "apps/**/*.{test,spec}.{ts,tsx}",
  "packages/**/*.{test,spec}.{ts,tsx}",
  // What every adapter of a port is tested with.
  "packages/**/__tests__/*Contract.ts",
]).flatMap(testIds);
const prefixes = process.argv.slice(2).filter((argument) => argument !== "--");

const report = compare(spec, tests, prefixes);

console.log(`${report.covered} of ${report.total} test cases have a test`);
for (const kind of ["missing", "duplicate", "unknown"] as const) {
  if (report[kind].length === 0) continue;
  console.log(`\n${kind} (${report[kind].length})`);
  for (const id of report[kind]) console.log(`  ${id}`);
}
if (report.total === 0) console.log("\nNo test case matches");

const passed =
  report.total > 0 &&
  report.missing.length + report.duplicate.length + report.unknown.length === 0;
process.exitCode = passed ? 0 : 1;
