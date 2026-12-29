/// <reference types="@cloudflare/vitest-plugin/types" />

import type { D1Migration } from "cloudflare:test";

// The bindings `vitest.config.integration.ts` gives the test Worker.
declare global {
  namespace Cloudflare {
    interface Env {
      DB: D1Database;
      IMAGES: R2Bucket;
      MAP: R2Bucket;
      GUEST_LIMITER: RateLimit;
      INTAKE_LIMITER: RateLimit;
      APP_URL: string;
      LINK_PROFILE_SOURCE: string;
      MIGRATIONS: D1Migration[];
    }
  }
}
