import { describe, expect, it } from "vitest";
import { Address, StoreName } from "../valueObject";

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
