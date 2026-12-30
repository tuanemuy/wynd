import type { Clock } from "@repo/core/domain/shared/ports/clock";

export const SystemClock: Clock = {
  now: () => new Date(),
};
