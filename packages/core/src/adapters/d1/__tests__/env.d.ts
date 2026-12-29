/// <reference types="@cloudflare/vitest-plugin/types" />

import type { D1Migration } from "cloudflare:test";

// The bindings `vitest.config.integration.ts` gives the test Worker.
declare global {
  namespace Cloudflare {
    interface Env {
      DB: D1Database;
      IMAGES: R2Bucket;
      MAP: R2Bucket;
      ASSETS: Fetcher;
      GUEST_LIMITER: RateLimit;
      INTAKE_LIMITER: RateLimit;
      LOGIN_LIMITER: RateLimit;
      LOGIN_EMAIL_LIMITER: RateLimit;
      REPORT_LIMITER: RateLimit;
      EMAIL: SendEmail;
      APP_URL: string;
      LINK_PROFILE_SOURCE: string;
      MAILER: string;
      OWNER_IDENTITY_PROVIDER: string;
      MIGRATIONS: D1Migration[];
    }
  }
}
