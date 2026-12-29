import { describe, expect, it } from "vitest";
import { locationStatements } from "../locationData";

const HEADER = "kind,label,reading,lat,lng";

describe("locationStatements", () => {
  it("only empties the table for data without a location", () => {
    expect([...locationStatements([HEADER, ""])]).toEqual([
      "DELETE FROM locations",
    ]);
  });

  it("refuses another header", () => {
    expect(() => [...locationStatements(["label,lat,lng"])]).toThrow(HEADER);
    expect(() => [...locationStatements([])]).toThrow(HEADER);
  });

  it.each([
    "town,谷中,やなか,35,139",
    "area,,やなか,35,139",
    "area,谷中,やなか,,139",
    "area,谷中,やなか,35",
    "area,谷中,やなか,91,139",
    "area,谷中,やなか,35,181",
    "area,谷中,やなか,35,139,1",
  ])("refuses the line %s", (line) => {
    expect(() => [
      ...locationStatements([HEADER, "area,根津,,35,139", line]),
    ]).toThrow("Line 3");
  });
});
