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
        queueProducers: {
          EVENTS_QUEUE: "wynd-events",
          // Registered so `createMessageBatch("…-events-dlq", …)` is
          // recognised by the test harness when exercising the DLQ
          // path; the app does not bind it as a producer.
          EVENTS_DLQ: "wynd-events-dlq",
        },
        // Mirror wrangler.toml so the DLQ routing wiring is the same
        // shape miniflare sees in production. Tests that go through
        // `createMessageBatch(...)` bypass dispatch and don't depend on
        // these values, but registering them keeps the per-batch
        // disposition (`retryBatch.retry`) consistent with how real
        // queues would surface the same handler decision, and prevents
        // silent drift when wrangler.toml is tuned.
        queueConsumers: {
          "wynd-events": {
            maxBatchSize: 25,
            maxBatchTimeout: 30,
            maxRetries: 3,
            deadLetterQueue: "wynd-events-dlq",
          },
          "wynd-events-dlq": {
            maxBatchSize: 25,
            maxBatchTimeout: 30,
            maxRetries: 1,
          },
        },
        bindings: {
          MIGRATIONS: migrations,
          APP_URL: "http://localhost:3000",
          EVENTS_QUEUE_NAME: "wynd-events",
          EVENTS_DLQ_NAME: "wynd-events-dlq",
        },
      },
    }),
  ],
  test: {
    include: [
      "apps/web/app/worker/cloudflare/**/*.integration.test.ts",
      "packages/core/src/adapters/d1/**/*.integration.test.ts",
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
