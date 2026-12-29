import { describe, expect, it } from "vitest";
import { addressStatements } from "../addressData";

const load = (...lines: string[]) =>
  addressStatements(["address,lat,lng", ...lines].join("\n"));
const line = "東京都台東区谷中1-2,35.72,139.766";

describe("addressStatements", () => {
  it.each([
    ["no block", "東京都台東区谷中,35.72,139.766"],
    ["no prefecture", "台東区谷中1-2,35.72,139.766"],
    ["no address", ",35.72,139.766"],
    ["no latitude", "東京都台東区谷中1-2,,139.766"],
    ["a longitude off the earth", "東京都台東区谷中1-2,35.72,181"],
    ["another column", `${line},1`],
  ])("names the line that holds %s", (_, broken) => {
    expect(() => load(line, broken)).toThrow("Line 3");
  });

  it("needs its header", () => {
    expect(() => addressStatements(line)).toThrow("address,lat,lng");
  });

  it("replaces all addresses, in statements of up to 200", () => {
    const statements = load(...Array.from({ length: 401 }, () => line));
    expect(statements[0]).toBe("DELETE FROM addresses");
    expect(statements).toHaveLength(4);
  });
});
