import { describe, expect, it } from "vitest";
import { RegistrationPolicy } from "../registrationPolicy";
import type { Place, StoreName } from "../valueObject";

const name = "港" as StoreName;
const place = { address: "東京都台東区谷中1-2-3" } as Place;

describe("RegistrationPolicy.decide", () => {
  it.each([
    [{ name, place, favored: false }, 1, "awaitingConfirmation"],
    [{ name, place, favored: false }, 2, "listed"],
    [{ name, place, favored: true }, 0, "listed"],
    [{ name: null, place, favored: true }, 2, "awaitingConfirmation"],
    [{ name, place: null, favored: true }, 2, "awaitingAddress"],
  ] as const)("%o with %i savers: %s", (facts, savers, decided) => {
    expect(RegistrationPolicy.decide(facts, savers)).toBe(decided);
  });
});
