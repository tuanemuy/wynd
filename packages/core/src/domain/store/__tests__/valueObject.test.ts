import { describe, expect, it } from "vitest";
import {
  Address,
  type ImageKey,
  StoreName,
  StoreProfile,
} from "../valueObject";

describe.each([
  ["StoreName", StoreName, 100],
  ["Address", Address, 200],
])("%s.parse", (_, type, max) => {
  it(`takes up to ${max} characters on one line`, () => {
    const longest = "あ".repeat(max);
    expect(type.parse(` ${longest} `)).toEqual({ ok: true, value: longest });
    expect(type.parse(`${longest}あ`).ok).toBe(false);
    expect(type.parse("a\nb").ok).toBe(false);
  });
});

describe("StoreProfile.create", () => {
  const iconKey = "icon" as ImageKey;

  it.each([
    [iconKey, "bio", { iconKey, bio: "bio" }],
    [iconKey, "", { iconKey, bio: null }],
    [null, " a\nb ", { iconKey: null, bio: " a\nb " }],
    [null, "𠮷".repeat(1000), { iconKey: null, bio: "𠮷".repeat(1000) }],
    [null, "", null],
    [null, null, null],
  ])("makes a profile of %j and a bio", (icon, bio, value) => {
    expect(StoreProfile.create({ iconKey: icon, bio })).toEqual({
      ok: true,
      value,
    });
  });

  it("refuses a bio of 1001 characters", () => {
    expect(StoreProfile.create({ iconKey, bio: "あ".repeat(1001) })).toEqual({
      ok: false,
      error: { kind: "InvalidBio" },
    });
  });
});
