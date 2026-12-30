import { describe, expect, it } from "vitest";
import { Email } from "../valueObject";

const ofLength = (length: number) =>
  `${"a".repeat(length - "@example.com".length)}@example.com`;

describe("Email.parse", () => {
  it.each([
    ["a@example.com", "a@example.com"],
    ["  A.B+c@Example.CO.JP \n", "a.b+c@example.co.jp"],
    ["a@b.c", "a@b.c"],
    [ofLength(254), ofLength(254)],
    [` ${ofLength(254)} `, ofLength(254)],
  ])("accepts %j", (raw, value) => {
    expect(Email.parse(raw)).toEqual({ ok: true, value });
  });

  it.each([
    "",
    " ",
    "a",
    "@example.com",
    "a@",
    "a@example",
    "a@.com",
    "a@example.",
    "a@example..com",
    "a@b@example.com",
    "a@exa mple.com",
    "a@example.com b",
    ofLength(255),
  ])("refuses %j", (raw) => {
    expect(Email.parse(raw)).toEqual({
      ok: false,
      error: { kind: "InvalidEmail" },
    });
  });
});
