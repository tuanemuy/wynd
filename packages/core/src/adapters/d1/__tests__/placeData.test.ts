import { describe, expect, it } from "vitest";
import { placeStatements } from "../placeData";

const line = {
  id: "a",
  name: "Cafe Luna",
  address: "東京都渋谷区神南1-1-1",
  lat: 35.664,
  lng: 139.699,
  type: "cafe",
  links: [],
};

describe("placeStatements", () => {
  it("skips empty lines", () => {
    expect(placeStatements("\n")).toEqual(["DELETE FROM places"]);
    expect(placeStatements(`${JSON.stringify(line)}\n\n`)).toHaveLength(2);
  });

  it.each([
    ["not JSON", "{"],
    ["a name with a space around it", JSON.stringify({ ...line, name: " a" })],
    ["no name", JSON.stringify({ ...line, name: "" })],
    [
      "an address over 200",
      JSON.stringify({ ...line, address: "a".repeat(201) }),
    ],
    ["a latitude off the earth", JSON.stringify({ ...line, lat: 91 })],
    ["an unknown field", JSON.stringify({ ...line, phone: "1" })],
  ])("names the line that holds %s", (_, broken) => {
    expect(() => placeStatements(`${JSON.stringify(line)}\n${broken}`)).toThrow(
      "Line 2",
    );
  });

  it("keeps every statement under the limit of D1", () => {
    const lines = Array.from({ length: 2000 }, () => JSON.stringify(line));
    for (const statement of placeStatements(lines.join("\n"))) {
      expect(new TextEncoder().encode(statement).length).toBeLessThan(100_000);
    }
  });
});
