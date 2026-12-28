import { GeoBounds, GeoPoint } from "@repo/core/domain/shared/geo";
import { describe, expect, it } from "vitest";
import { formatRange, parseRange, positionIn, rangeAround } from "../range";
import { nearbyInputSchema } from "../schema";
import { validateExploreSearch } from "../search";

const TOKYO = { lat: 35.681236, lng: 139.767125 };

const distance = (
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
) => {
  const [from, to] = [GeoPoint.create(a), GeoPoint.create(b)];
  if (!from.ok || !to.ok) throw new Error("Invalid point");
  return GeoPoint.distance(from.value, to.value);
};

describe("rangeAround", () => {
  it("reaches one kilometer from the center in the four directions", () => {
    const { center, bounds } = rangeAround(TOKYO);
    for (const point of [
      { lat: bounds.north, lng: center.lng },
      { lat: bounds.south, lng: center.lng },
      { lat: center.lat, lng: bounds.east },
      { lat: center.lat, lng: bounds.west },
    ]) {
      expect(Math.abs(distance(center, point) - 1000)).toBeLessThan(2);
    }
  });

  it("crosses the 180th meridian", () => {
    expect(rangeAround({ lat: 0, lng: 179.999 }).bounds).toMatchObject({
      west: 179.99001,
      east: -179.99201,
    });
    expect(rangeAround({ lat: 0, lng: -179.999 }).bounds).toMatchObject({
      west: 179.99201,
      east: -179.99001,
    });
  });

  it.each([90, -90, 89.999])("stays on the earth at the latitude %d", (lat) => {
    const { bounds } = rangeAround({ lat, lng: 10 });
    expect(GeoBounds.create(bounds).ok).toBe(true);
    expect(bounds).toMatchObject({ west: -180, east: 180 });
  });
});

describe("parseRange", () => {
  it("reads back what formatRange wrote", () => {
    const range = rangeAround(TOKYO);
    expect(parseRange(formatRange(range))).toEqual(range);
  });

  it("accepts the edges of the world", () => {
    expect(parseRange("90,180,-90,-180,90,180")).not.toBeNull();
  });

  it.each([
    [undefined],
    [null],
    [35],
    [""],
    ["1,2,3,4,5"],
    ["1,2,3,4,5,6,7"],
    ["1,2,,4,5,6"],
    ["1,2,x,4,5,6"],
    ["90.1,0,0,0,0,0"],
    ["0,180.1,0,0,0,0"],
    ["0,0,-91,0,0,0"],
    ["0,0,0,-181,0,0"],
    ["0,0,0,0,91,0"],
    ["0,0,0,0,0,181"],
    ["0,0,2,0,1,0"],
    ["0,0,0,0,Infinity,0"],
  ])("rejects %s", (raw) => {
    expect(parseRange(raw)).toBeNull();
  });
});

describe("positionIn", () => {
  it("puts the center of a range in the middle", () => {
    const { center, bounds } = rangeAround(TOKYO);
    const { x, y } = positionIn(bounds, center);
    expect(x).toBeCloseTo(0.5, 2);
    expect(y).toBeCloseTo(0.5, 2);
  });

  it("goes from the north west to the south east", () => {
    const bounds = { south: 0, west: 10, north: 10, east: 20 };
    expect(positionIn(bounds, { lat: 10, lng: 10 })).toEqual({ x: 0, y: 0 });
    expect(positionIn(bounds, { lat: 0, lng: 19 })).toEqual({ x: 0.9, y: 1 });
  });

  it("keeps the order over the 180th meridian", () => {
    const bounds = { south: 0, west: 179, north: 1, east: -179 };
    expect(positionIn(bounds, { lat: 1, lng: 180 }).x).toBe(0.5);
    expect(positionIn(bounds, { lat: 1, lng: -179.5 }).x).toBe(0.75);
  });

  it("copes with a range without a size", () => {
    const bounds = { south: 1, west: 1, north: 1, east: 1 };
    expect(positionIn(bounds, { lat: 1, lng: 1 })).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe("validateExploreSearch", () => {
  const range = formatRange(rangeAround(TOKYO));

  it("keeps the range, the categories and the view", () => {
    expect(
      validateExploreSearch({ range, categories: "food,cafe", view: "map" }),
    ).toEqual({ range, categories: "cafe,food", view: "map" });
  });

  it("drops what is not valid, and the default view", () => {
    expect(
      validateExploreSearch({
        range: "somewhere",
        categories: "nothing",
        view: "list",
        other: 1,
      }),
    ).toEqual({});
    expect(
      validateExploreSearch({ range: 1, categories: 2, view: "globe" }),
    ).toEqual({});
    expect(
      validateExploreSearch({ categories: "food,x,food,toString" }),
    ).toEqual({ categories: "food" });
  });
});

describe("nearbyInputSchema", () => {
  it("turns the URL into the input", () => {
    const range = rangeAround(TOKYO);
    expect(
      nearbyInputSchema.parse({
        range: formatRange(range),
        categories: "food",
      }),
    ).toEqual({ range, categories: ["food"] });
    expect(
      nearbyInputSchema.parse({ range: formatRange(range) }).categories,
    ).toBeNull();
  });

  it("rejects an invalid range", () => {
    expect(nearbyInputSchema.safeParse({ range: "1,2" }).success).toBe(false);
  });
});
