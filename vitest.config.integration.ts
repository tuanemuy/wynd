import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Integration tests run inside a Workers isolate (Miniflare) with a
// real `env.DB` D1 binding backed by an in-memory SQLite database.
// Anything matching `*.integration.test.ts` is included; pure unit
// tests run via the Node-pool `vitest.config.ts` instead.
const migrationsPath = path.join(
  import.meta.dirname,
  "packages/core/src/adapters/d1/migrations",
);

const migrations = await readD1Migrations(migrationsPath);

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    cloudflareTest({
      miniflare: {
        compatibilityDate: "2026-05-01",
        compatibilityFlags: ["nodejs_compat"],
        d1Databases: ["DB"],
        r2Buckets: ["IMAGES", "MAP"],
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
