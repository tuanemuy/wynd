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

  it("limits each entry in a namespace of its own", () => {
    const limits = [
      ...toml.matchAll(
        /^\[\[ratelimits\]\]\nname = "(\w+)"\nnamespace_id = "(\d+)"\nsimple = \{ limit = \d+, period = 60 \}/gm,
      ),
    ];
    const stage =
      { "wrangler.toml": "1", "wrangler.staging.toml.tpl": "2" }[file] ?? "3";
    expect(limits.map(([, name, namespace]) => [name, namespace])).toEqual([
      ["GUEST_LIMITER", `100${stage}`],
      ["INTAKE_LIMITER", `101${stage}`],
      ["LOGIN_LIMITER", `102${stage}`],
      ["LOGIN_EMAIL_LIMITER", `103${stage}`],
      ["REPORT_LIMITER", `104${stage}`],
    ]);
  });

  it("reads made-up accounts only locally", () => {
    const [, source] = /^LINK_PROFILE_SOURCE = "(\w+)"/m.exec(toml) ?? [];
    expect(source).toBe(file === "wrangler.toml" ? "sample" : "instagram");
  });

  it("lets owners sign in on a made-up page only locally", () => {
    const [, provider] = /^OWNER_IDENTITY_PROVIDER = "(\w+)"/m.exec(toml) ?? [];
    expect(provider).toBe(file === "wrangler.toml" ? "sample" : "instagram");
  });

  it("mails only once deployed, from the one address it may use", () => {
    const [, mailer] = /^MAILER = "(\w+)"/m.exec(toml) ?? [];
    const [, from] = /^MAIL_FROM = "(.+)"/m.exec(toml) ?? [];
    const [, allowed] =
      /^\[\[send_email\]\]\nname = "EMAIL"\nallowed_sender_addresses = \["(.+)"\]/m.exec(
        toml,
      ) ?? [];
    expect([mailer, from, allowed]).toEqual(
      file === "wrangler.toml"
        ? ["sample", undefined, undefined]
        : ["cloudflare", "noreply@maku-ja.com", "noreply@maku-ja.com"],
    );
  });

  it("declares a single Worker", () => {
    expect(toml).not.toMatch(/^\[\[?(env|services)\b/m);
  });
});
