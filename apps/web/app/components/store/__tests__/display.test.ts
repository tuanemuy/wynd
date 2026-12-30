import { describe, expect, it } from "vitest";
import { displayDistance } from "../distance";

describe("displayDistance", () => {
  it.each([
    [0, "0 m"],
    [280.4, "280 m"],
    [999.4, "999 m"],
    [999.5, "1.0 km"],
    [1240, "1.2 km"],
  ])("shows %d meters as %s", (meters, text) => {
    expect(displayDistance(meters)).toBe(text);
  });
});
