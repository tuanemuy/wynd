import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { addressStatements } from "@repo/core/adapters/d1/addressData";
import { locationStatements } from "@repo/core/adapters/d1/locationData";
import { placeStatements } from "@repo/core/adapters/d1/placeData";
import { unstable_readConfig, unstable_startWorker } from "wrangler";

/**
 * Fills the local D1 and R2 with made-up stores, a map of the streets around
 * them, and a few locations, places and addresses to search for. The work runs in a local
 * Worker over the files of `wrangler dev`, so it cannot reach a deployed
 * database. Running it again brings the stores back to how `stores.ts` has them.
 *
 * `--persist-to` is that of `wrangler dev`.
 */
const { values } = parseArgs({
  options: { "persist-to": { type: "string", default: ".wrangler/state" } },
});

const directory = import.meta.dirname;
const config = unstable_readConfig({
  config: path.join(directory, "../wrangler.toml"),
});
const [database] = config.d1_databases;
const buckets = Object.fromEntries(
  config.r2_buckets.map(({ binding, bucket_name }) => [
    binding,
    { type: "r2_bucket", bucket_name },
  ]),
);
const vars = Object.fromEntries(
  Object.entries(config.vars).map(([name, value]) => [
    name,
    { type: "plain_text", value },
  ]),
);

const worker = await unstable_startWorker({
  config: path.join(directory, "wrangler.toml"),
  compatibilityDate: config.compatibility_date,
  compatibilityFlags: config.compatibility_flags,
  bindings: {
    DB: { type: "d1", database_id: database.database_id },
    ...buckets,
    ...vars,
  },
  build: { bundle: true },
  dev: {
    remote: false,
    persist: path.join(directory, "..", values["persist-to"]),
    server: { hostname: "127.0.0.1", port: 0 },
    inspector: false,
    watch: false,
    logLevel: "warn",
  },
});

async function send(pathname, init) {
  const response = await worker.fetch(`http://localhost/${pathname}`, init);
  if (!response.ok) throw new Error(await response.text());
  return response.text();
}

const IMAGES = {
  "seed-mizune": "mizune.jpg",
  "seed-letters": "letters.jpg",
  "seed-records": "records.jpg",
  "seed-closed": "closed.jpg",
  "seed-icon": "icon.png",
};

try {
  for (const [key, file] of Object.entries(IMAGES)) {
    const body = await readFile(path.join(directory, "images", file));
    await send(key, { method: "PUT", body });
  }
  for (const [file, toStatements] of [
    ["locations.csv", locationStatements],
    ["places.jsonl", placeStatements],
    ["addresses.csv", addressStatements],
  ]) {
    const data = await readFile(path.join(directory, file), "utf8");
    await send("data", {
      method: "POST",
      body: JSON.stringify(toStatements(data)),
    });
  }
  console.log(await send("", { method: "POST" }));
} finally {
  await worker.dispose();
}
