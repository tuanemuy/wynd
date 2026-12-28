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

  it("declares a single Worker", () => {
    expect(toml).not.toMatch(/^\[\[?(env|services)\b/m);
  });
});
