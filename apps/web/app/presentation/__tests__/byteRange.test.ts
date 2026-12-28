import { describe, expect, it } from "vitest";
import { parseByteRange } from "../byteRange";

describe("parseByteRange", () => {
  it.each([
    ["bytes=0-0", { offset: 0, length: 1 }],
    ["bytes=5-9", { offset: 5, length: 5 }],
    ["bytes=1000-1999", { offset: 1000, length: 1000 }],
  ])("reads %s", (header, range) => {
    expect(parseByteRange(header)).toEqual(range);
  });

  it("reads a range without an end up to any end", () => {
    const range = parseByteRange("bytes=5-");
    expect(range?.offset).toBe(5);
    expect(range?.length).toBeGreaterThan(1e12);
  });

  it.each([
    null,
    "",
    "bytes=-5",
    "bytes=9-5",
    "bytes=0-1,3-4",
    "items=0-1",
    "x bytes=0-1",
  ])("asks for the whole file with %s", (header) => {
    expect(parseByteRange(header)).toBeNull();
  });
});
