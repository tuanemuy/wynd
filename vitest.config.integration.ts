import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import type { Plugin } from "vitest/config";
import { defineConfig } from "vitest/config";
import { FONT_PARTS_FILE } from "./packages/core/src/adapters/preview/fontFiles.ts";
import {
  listFontParts,
  readFontPart,
} from "./packages/core/src/adapters/preview/fontParts.ts";

// Integration tests run inside a Workers isolate (Miniflare) with a
// real `env.DB` D1 binding backed by an in-memory SQLite database.
// Anything matching `*.integration.test.ts` is included; pure unit
// tests run via the Node-pool `vitest.config.ts` instead.
const migrationsPath = path.join(
  import.meta.dirname,
  "packages/core/src/adapters/d1/migrations",
);

/** The static files that the build makes of the fonts. */
const previewFont = async (request: Request): Promise<Response> => {
  const file = path.basename(new URL(request.url).pathname);
  return new Response(
    file === FONT_PARTS_FILE
      ? JSON.stringify(await listFontParts())
      : new Uint8Array(await readFontPart(file)),
  );
};

/**
 * Has the runtime load `.wasm` files, as compiled modules like those of the
 * build of the app. Vite would run them instead.
 */
const compiledWasm: Plugin = {
  name: "wynd:compiled-wasm",
  enforce: "pre",
  load: (id) =>
    id.endsWith(".wasm")
      ? `import { createRequire } from "node:module";
const wasm = createRequire(${JSON.stringify(id)})(${JSON.stringify(`./${path.basename(id)}`)});
export default wasm.default ?? wasm;`
      : null,
};

const migrations = await readD1Migrations(migrationsPath);

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    compiledWasm,
    cloudflareTest({
      miniflare: {
        compatibilityDate: "2026-05-01",
        compatibilityFlags: ["nodejs_compat"],
        d1Databases: ["DB"],
        r2Buckets: ["IMAGES", "MAP"],
        serviceBindings: { ASSETS: previewFont },
        ratelimits: {
          GUEST_LIMITER: {
            namespace_id: "1",
            simple: { limit: 2, period: 60 },
          },
          INTAKE_LIMITER: {
            namespace_id: "2",
            simple: { limit: 2, period: 60 },
          },
          LOGIN_LIMITER: {
            namespace_id: "3",
            simple: { limit: 3, period: 60 },
          },
          LOGIN_EMAIL_LIMITER: {
            namespace_id: "4",
            simple: { limit: 2, period: 60 },
          },
          REPORT_LIMITER: {
            namespace_id: "5",
            simple: { limit: 2, period: 60 },
          },
        },
        email: { send_email: [{ name: "EMAIL" }] },
        bindings: {
          MIGRATIONS: migrations,
          APP_URL: "http://localhost:3000",
          LINK_PROFILE_SOURCE: "sample",
          MAILER: "sample",
          OWNER_IDENTITY_PROVIDER: "sample",
        },
      },
    }),
  ],
  test: {
    include: [
      "apps/web/app/worker/cloudflare/**/*.integration.test.ts",
      "apps/web/app/presentation/**/*.integration.test.ts",
      "packages/core/src/adapters/**/*.integration.test.ts",
      "packages/core/src/application/**/*.integration.test.ts",
    ],
    exclude: ["**/node_modules/**", "**/dist/**", "**/.direnv/**"],
    setupFiles: ["packages/core/src/adapters/d1/__tests__/setup.ts"],
    // The Workers isolate does not see the host's environment variables.
    env: { FC_NUM_RUNS: process.env.FC_NUM_RUNS ?? "100" },
    // Leaves room for the nightly run count and for shrinking a failure.
    testTimeout: 120_000,
  },
});
