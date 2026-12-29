import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SCHEDULE } from "../handlers";

// A mismatch between these files and the code only shows up once deployed.
const webRoot = path.resolve(import.meta.dirname, "../../../..");

describe.each([
  "wrangler.toml",
  "wrangler.staging.toml.tpl",
  "wrangler.production.toml.tpl",
])("%s", (file) => {
  const toml = readFileSync(path.join(webRoot, file), "utf8").replace(
    /^\s*#.*$/gm,
    "",
  );

  it("schedules exactly the crons the Worker has jobs for", () => {
    const [, crons = ""] = /^crons = \[([^\]]*)\]/m.exec(toml) ?? [];
    expect(
      [...crons.matchAll(/"([^"]*)"/g)].map(([, cron]) => cron).sort(),
    ).toEqual(Object.keys(SCHEDULE).sort());
  });

  it("binds the buckets the app reads", () => {
    const buckets = [
      ...toml.matchAll(
        /^\[\[r2_buckets\]\]\nbinding = "(\w+)"\nbucket_name = "(.+)"/gm,
      ),
    ];
    expect(buckets.map(([, binding]) => binding)).toEqual(["IMAGES", "MAP"]);
    expect(new Set(buckets.map(([, , name]) => name)).size).toBe(2);
  });

  it("limits the start of guests, in a namespace of its own", () => {
    const [, namespace] =
      /^\[\[ratelimits\]\]\nname = "GUEST_LIMITER"\nnamespace_id = "(\d+)"\nsimple = \{ limit = \d+, period = 60 \}/m.exec(
        toml,
      ) ?? [];
    expect(namespace).toBe(
      { "wrangler.toml": "1001", "wrangler.staging.toml.tpl": "1002" }[file] ??
        "1003",
    );
  });

  it("declares a single Worker", () => {
    expect(toml).not.toMatch(/^\[\[?(env|services)\b/m);
  });
});
