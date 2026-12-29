import { env } from "cloudflare:test";
import { expect, it } from "vitest";
import { createRateLimiter } from "../rateLimiter";

it("refuses what goes over the limit of one key only", async () => {
  const limiter = createRateLimiter(env.GUEST_LIMITER);
  const answers: boolean[] = [];
  for (let i = 0; i < 3; i++) answers.push(await limiter.allows("a"));
  expect(answers).toEqual([true, true, false]);
  expect(await limiter.allows("b")).toBe(true);
});
