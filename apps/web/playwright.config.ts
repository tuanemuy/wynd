import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

// A browser that is already installed, for machines that cannot download one.
const { PLAYWRIGHT_CHROMIUM_PATH } = process.env;

// Runs against the build output, not `pnpm dev`: the route caching differs
// between the two. `pnpm test:e2e` builds and migrates first.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
    // `page.route` does not see what goes through one. `app/pwa.spec.ts` lets
    // it in.
    serviceWorkers: "block",
    launchOptions: PLAYWRIGHT_CHROMIUM_PATH
      ? { executablePath: PLAYWRIGHT_CHROMIUM_PATH }
      : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `wrangler dev --port ${PORT} --persist-to .wrangler/e2e --var APP_URL:http://localhost:${PORT}`,
    url: `http://localhost:${PORT}`,
  },
});
