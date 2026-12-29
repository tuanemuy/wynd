#!/usr/bin/env tsx
/**
 * Renders `wrangler.<stage>.toml` from its `.tpl` with the outputs of the
 * `wynd-cf-resources` Pulumi stack, which `pulumi up` has to have made.
 *
 * Usage: pnpm cf:render:<stage>
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderWranglerConfig } from "./wranglerTemplate";

const STAGES = ["staging", "production"];

const stage = process.argv[2];
if (stage === undefined || !STAGES.includes(stage)) {
  console.error(`usage: pnpm cf:render:<${STAGES.join("|")}>`);
  process.exit(1);
}

const webRoot = resolve(import.meta.dirname, "..");
const resources = resolve(webRoot, "../../infra/cloudflare/pulumi/resources");
const outputs = execFileSync(
  "pulumi",
  ["-C", resources, "-s", stage, "stack", "output", "--json"],
  { encoding: "utf8" },
);
const file = resolve(webRoot, `wrangler.${stage}.toml`);
const template = readFileSync(`${file}.tpl`, "utf8");
writeFileSync(file, renderWranglerConfig(template, JSON.parse(outputs)));
console.log(`wrote ${file}`);
