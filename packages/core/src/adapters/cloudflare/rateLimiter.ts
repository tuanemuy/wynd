import type { RateLimit } from "@cloudflare/workers-types";
import type { RateLimiter } from "@repo/core/application/ports/rateLimiter";

/** The limit itself is that of the binding, in the wrangler configs. */
export function createRateLimiter(binding: RateLimit): RateLimiter {
  return {
    allows: async (key) => (await binding.limit({ key })).success,
  };
}
