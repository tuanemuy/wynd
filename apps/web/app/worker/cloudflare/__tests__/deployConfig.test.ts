import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  assertServerEnv,
  DECLARED_AS,
  SERVICES,
  type ServerEnv,
  type Setting,
} from "@repo/core/application/di/serverEnv";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { type Unstable_Config, unstable_readConfig } from "wrangler";
import { renderWranglerConfig } from "../../../../scripts/wranglerTemplate";
import { SCHEDULE } from "../handlers";

// A mismatch between the configs, what Pulumi makes and what the code reads
// only shows up once deployed.
const webRoot = path.resolve(import.meta.dirname, "../../../..");
const infraRoot = path.resolve(webRoot, "../../infra/cloudflare/pulumi");
const directory = mkdtempSync(path.join(tmpdir(), "wynd-config-"));
afterAll(() => rmSync(directory, { recursive: true }));

type Made = Readonly<{ type: string; inputs: Record<string, unknown> }>;
type Stage = "staging" | "production";

/** Runs the Pulumi programs of a stage, without Pulumi or Cloudflare. */
async function runPulumi(stage: Stage) {
  vi.resetModules();
  const { runtime, output } = createRequire(
    path.join(infraRoot, "package.json"),
  )("@pulumi/pulumi") as {
    runtime: {
      setMocks: (mocks: object, ...stack: (string | boolean)[]) => void;
      setAllConfig: (config: Record<string, string>) => void;
    };
    output: (value: unknown) => {
      apply: (use: (value: Record<string, unknown>) => void) => void;
    };
  };
  const made: Made[] = [];
  let outputs: Record<string, unknown> = {};
  const mocks = {
    call: ({ inputs }: Pick<Made, "inputs">) => ({ ...inputs, id: "zone-id" }),
    newResource: ({ type, name, inputs }: Made & { name: string }) => {
      made.push({ type, inputs });
      return type === "pulumi:pulumi:StackReference"
        ? { id: name, state: { ...inputs, outputs } }
        : { id: `${name}-id`, state: inputs };
    },
  };
  const run = async (program: string) => {
    runtime.setMocks(mocks, `wynd-cf-${program}`, stage, false, "wynd");
    const require = createRequire(path.join(infraRoot, "package.json"));
    for (const file of Object.keys(require.cache)) {
      if (file.startsWith(path.join(infraRoot, program))) {
        delete require.cache[file];
      }
    }
    const module = await import(path.join(infraRoot, program, "index.ts"));
    return new Promise<Record<string, unknown>>((resolve) =>
      output({ ...module }).apply(resolve),
    );
  };

  const settings = readFileSync(
    path.join(infraRoot, `resources/Pulumi.${stage}.yaml`),
    "utf8",
  );
  runtime.setAllConfig(
    Object.fromEntries(
      [...settings.matchAll(/^ {2}(\S+?:\S+): (.+)$/gm)].map(
        ([, key = "", value = ""]) => [key, value],
      ),
    ),
  );
  outputs = await run("resources");
  await run("routes");
  return { made, outputs };
}

type Config = Unstable_Config;

/** The names of the settings that a config declares, by the kind of each. */
const declared = (config: Config): Record<string, string[]> => ({
  d1_databases: config.d1_databases.map(({ binding }) => binding),
  r2_buckets: config.r2_buckets.map(({ binding }) => binding),
  assets: config.assets?.binding ? [config.assets.binding] : [],
  ratelimits: config.ratelimits.map(({ name }) => name),
  send_email: config.send_email.map(({ name }) => name),
  vars: Object.keys(config.vars),
  secrets: [...(config.secrets?.required ?? [])],
});

/** What the services that a config selects need besides the settings of all. */
function settingsOf(config: Config): Setting[] {
  const optional = new Set<Setting>(
    Object.values(SERVICES).flatMap((services) =>
      Object.values(services).flat(),
    ),
  );
  const needed = Object.entries(SERVICES).flatMap(([name, services]) => {
    const needs = new Map<unknown, readonly Setting[]>(
      Object.entries(services),
    );
    return needs.get(config.vars[name]) ?? [];
  });
  return (Object.keys(DECLARED_AS) as Setting[]).filter(
    (name) => !optional.has(name) || needed.includes(name),
  );
}

const readConfig = (name: string, toml: string): Config => {
  const file = path.join(directory, `${name}.toml`);
  writeFileSync(file, toml);
  return unstable_readConfig({ config: file });
};

describe.each([
  "local",
  "staging",
  "production",
] as const)("the config of %s", (stage) => {
  let config: Config;
  let pulumi: Awaited<ReturnType<typeof runPulumi>> | null = null;
  const warn = vi.spyOn(console, "warn");

  beforeAll(async () => {
    warn.mockClear();
    const read = (file: string) =>
      readFileSync(path.join(webRoot, file), "utf8");
    if (stage === "local") {
      config = readConfig(stage, read("wrangler.toml"));
      return;
    }
    pulumi = await runPulumi(stage);
    const template = read(`wrangler.${stage}.toml.tpl`);
    config = readConfig(stage, renderWranglerConfig(template, pulumi.outputs));
  });

  it("has no field that wrangler does not know", () => {
    expect(warn).not.toHaveBeenCalled();
  });

  it("declares exactly the settings the Worker reads", () => {
    const expected: Record<string, string[]> = {
      d1_databases: [],
      r2_buckets: [],
      assets: [],
      ratelimits: [],
      send_email: [],
      vars: [],
      secrets: [],
    };
    for (const name of settingsOf(config)) {
      expected[DECLARED_AS[name]]?.push(name);
    }
    const sorted = (names: Record<string, string[]>) =>
      Object.fromEntries(
        Object.entries(names).map(([kind, each]) => [kind, [...each].sort()]),
      );
    expect(sorted(declared(config))).toEqual(sorted(expected));
  });

  it("lets the Worker start", () => {
    const bound = Object.fromEntries(
      Object.values(declared(config))
        .flat()
        .map((name) => [name, {}]),
    );
    const env = { ...bound, ...config.vars } as unknown as ServerEnv;
    expect(() => assertServerEnv(env)).not.toThrow();
  });

  it("binds nothing else", () => {
    const others = [
      config.kv_namespaces,
      config.services,
      config.queues.producers,
      config.queues.consumers,
      config.durable_objects.bindings,
      config.workflows,
      config.vectorize,
      config.hyperdrive,
      config.analytics_engine_datasets,
    ];
    expect(others.flat()).toEqual([]);
  });

  it("schedules exactly the crons the Worker has jobs for", () => {
    expect([...(config.triggers.crons ?? [])].sort()).toEqual(
      Object.keys(SCHEDULE).sort(),
    );
  });

  it("limits each entry in a namespace of its own", () => {
    const digit = { local: "1", staging: "2", production: "3" }[stage];
    const ids = config.ratelimits.map(({ namespace_id }) => namespace_id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(new RegExp(`^10\\d${digit}$`));
  });

  it("runs the same code as the other stages", () => {
    expect(config).toMatchObject({
      compatibility_date: "2026-05-01",
      compatibility_flags: ["nodejs_compat"],
      assets: { directory: expect.stringMatching(/dist\/client$/) },
    });
    expect(config.main).toMatch(/app\/server\.cloudflare\.ts$/);
    expect(config.d1_databases[0]?.migrations_dir).toBe(
      "../../packages/core/src/adapters/d1/migrations",
    );
  });

  it("selects made-up services only locally", () => {
    const { MAILER, LINK_PROFILE_SOURCE, OWNER_IDENTITY_PROVIDER } =
      config.vars;
    const selected = [MAILER, LINK_PROFILE_SOURCE, OWNER_IDENTITY_PROVIDER];
    // What is "none" waits for the app of Meta. See docs/meta_app.md.
    const expected = {
      local: ["sample", "sample", "sample"],
      staging: ["cloudflare", "none", "none"],
      production: ["cloudflare", "instagram", "none"],
    };
    expect(selected).toEqual(expected[stage]);
  });

  if (stage === "local") return;

  it("mails from the one address that it may use", () => {
    expect(config.vars.MAIL_FROM).toBe("noreply@maku-ja.com");
    expect(config.send_email).toEqual([
      {
        name: "EMAIL",
        allowed_sender_addresses: ["noreply@maku-ja.com"],
      },
    ]);
  });

  it("keeps the logs, limits the CPU, and answers at its domain only", () => {
    expect(config).toMatchObject({
      observability: { enabled: true },
      limits: { cpu_ms: 30_000 },
      workers_dev: false,
      preview_urls: false,
    });
  });

  it("binds what Pulumi makes, and Pulumi makes nothing else", () => {
    const made = pulumi?.made ?? [];
    const named = (type: string) =>
      made
        .filter((each) => each.type.endsWith(`:${type}`))
        .map(({ inputs }) => inputs.name);
    expect(config.name).toBe(`wynd-${stage}`);
    expect(named("D1Database")).toEqual([
      config.d1_databases[0]?.database_name,
    ]);
    expect(config.d1_databases[0]?.database_id).toBe("db-id");
    expect(named("R2Bucket")).toEqual(
      config.r2_buckets.map(({ bucket_name }) => bucket_name),
    );
    expect(new Set(named("R2Bucket")).size).toBe(2);
    const domains = made.filter(({ type }) => type.endsWith("WorkersDomain"));
    expect(domains.map(({ inputs }) => inputs)).toEqual([
      expect.objectContaining({
        zoneId: "zone-id",
        service: config.name,
        hostname: new URL(String(config.vars.APP_URL)).host,
      }),
    ]);
    // The database, two buckets, the domain and the reference to the stack.
    const resources = made.filter(({ type }) => !type.includes(":Stack:"));
    expect(resources.length).toBeLessThanOrEqual(5);
  });

  it("has the database that the commands of the package name", () => {
    const { scripts } = JSON.parse(
      readFileSync(path.join(webRoot, "package.json"), "utf8"),
    ) as { scripts: Record<string, string> };
    const database = config.d1_databases[0]?.binding;
    for (const command of ["apply", "execute"]) {
      expect(scripts[`db:${command}:${stage}`]).toContain(` ${database} `);
    }
  });
});
