import { describe, expect, it } from "vitest";
import { groupPins } from "../groupPins";
import { scaleOf } from "../scale";

const EQUATOR_METERS_PER_DEGREE = 40_075_017 / 360;
/** `meters` east of a point on the equator. */
const pin = (meters: number) => ({
  meters,
  location: { lat: 0, lng: meters / EQUATOR_METERS_PER_DEGREE },
});
/** Where a pixel is this many meters on the equator. */
const zoomFor = (metersPerPixel: number) =>
  Math.log2(40_075_017 / 512 / metersPerPixel);

const groups = (meters: number[], zoom: number) =>
  groupPins(meters.map(pin), zoom).map((group) =>
    group.map((member) => member.meters),
  );

describe("groupPins", () => {
  it("puts pins together that are less than 40 px apart", () => {
    expect(groups([0, 39], zoomFor(1))).toEqual([[0, 39]]);
    expect(groups([0, 41], zoomFor(1))).toEqual([[0], [41]]);
    expect(groups([0, 41], zoomFor(2))).toEqual([[0, 41]]);
  });

  it("measures between the pins, wherever they are", () => {
    expect(groups([5000, 5030], zoomFor(1))).toEqual([[5000, 5030]]);
    const south = (lat: number) => ({ location: { lat, lng: 0 } });
    const near = [south(40), south(40.0001)];
    expect(groupPins(near, zoomFor(1))).toHaveLength(1);
  });

  it("measures from the first of a group, and keeps the order", () => {
    expect(groups([0, 30, 60, 10], zoomFor(1))).toEqual([[0, 30, 10], [60]]);
  });

  it("measures north and south as the map draws them", () => {
    const north = (lat: number) => ({ location: { lat, lng: 0 } });
    // At 60 degrees a degree of latitude is drawn twice as long.
    const degrees = 30 / EQUATOR_METERS_PER_DEGREE;
    expect(groupPins([north(0), north(degrees)], zoomFor(1))).toHaveLength(1);
    expect(
      groupPins([north(60), north(60 + degrees)], zoomFor(1)),
    ).toHaveLength(2);
  });

  it("has no groups without pins", () => {
    expect(groupPins([], 10)).toEqual([]);
  });
});

describe("scaleOf", () => {
  it.each([
    [1, "50 m", 50],
    [2, "100 m", 50],
    [4, "200 m", 50],
    [100, "5 km", 50],
    [20, "1 km", 50],
    [10.1, "500 m", 50],
  ])("fits %d meters per pixel", (metersPerPixel, label, width) => {
    expect(scaleOf(0, zoomFor(metersPerPixel))).toEqual({ label, width });
  });

  it("is as wide as 64 px, and no wider", () => {
    expect(scaleOf(0, zoomFor(50 / 64) + 1e-9)).toEqual({
      label: "20 m",
      width: 26,
    });
    expect(scaleOf(0, zoomFor(50 / 64) - 1e-9)).toEqual({
      label: "50 m",
      width: 64,
    });
  });

  it("shrinks away from the equator", () => {
    expect(scaleOf(60, zoomFor(2))).toEqual({ label: "50 m", width: 50 });
  });
});
