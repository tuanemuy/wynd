import { describe, expect, it, vi } from "vitest";
import { SystemClock } from "../clock";
import { UuidV7Generator } from "../idGenerator";

describe("SystemClock", () => {
  it("TC-ports-clock-01 returns the current time", () => {
    vi.useFakeTimers({ now: new Date("2026-01-01T10:00:00.123Z") });
    const now = SystemClock.now();
    vi.useRealTimers();
    expect(now).toBeInstanceOf(Date);
    expect(now.toISOString()).toBe("2026-01-01T10:00:00.123Z");
  });
});

describe("UuidV7Generator", () => {
  it("TC-ports-idGenerator-01 returns a UUID", () => {
    expect(UuidV7Generator.newId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("TC-ports-idGenerator-02 never repeats an id", () => {
    const ids = Array.from({ length: 1000 }, () => UuidV7Generator.newId());
    expect(new Set(ids).size).toBe(1000);
  });
});
