import { describe, expect, it } from "vitest";
import { RegistrationPolicy } from "../registrationPolicy";
import { type Place, StoreLink, type StoreName } from "../valueObject";

const name = "港" as StoreName;
const place = { address: "東京都台東区谷中1-2-3" } as Place;

describe("RegistrationPolicy.decide", () => {
  it.each([
    [{ name, place, favored: false }, 1, null, "awaitingConfirmation"],
    [{ name, place, favored: false }, 2, null, "listed"],
    [{ name, place, favored: true }, 0, null, "listed"],
    [{ name, place, favored: false }, 1, "userSave", "awaitingConfirmation"],
    [{ name, place, favored: false }, 0, "admin", "awaitingConfirmation"],
    [{ name, place, favored: false }, 0, "survey", "listed"],
    [{ name: null, place, favored: true }, 2, "survey", "awaitingConfirmation"],
    [{ name, place: null, favored: true }, 2, "survey", "awaitingAddress"],
  ] as const)("%o with %i savers from %s: %s", (facts, savers, origin, decided) => {
    expect(RegistrationPolicy.decide(facts, savers, origin)).toBe(decided);
  });
});

describe("RegistrationPolicy.favors", () => {
  const link = (url: string) => {
    const parsed = StoreLink.parse(url);
    if (!parsed.ok) throw new Error(url);
    return parsed.value;
  };

  it.each([
    ["https://instagram.com/a", true, true],
    ["https://instagram.com/a", false, false],
    ["https://tiktok.com/@a", true, false],
    ["https://a.example", true, false],
  ])("%s with professional %s: %s", (url, professional, favored) => {
    expect(RegistrationPolicy.favors(link(url), professional)).toBe(favored);
  });
});

describe("RegistrationPolicy.saversAtCreation", () => {
  it.each([
    ["userSave", 1],
    ["admin", 0],
    ["survey", 0],
  ] as const)("%s: %i", (origin, savers) => {
    expect(RegistrationPolicy.saversAtCreation(origin)).toBe(savers);
  });
});
