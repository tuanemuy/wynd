import { GeoBounds, GeoPoint } from "@repo/core/domain/shared/geo";
import { describe, expect, it } from "vitest";
import {
  formatRange,
  type Location,
  parseRange,
  type Range,
  rangeAround,
  rangeOver,
  rangeShown,
} from "../range";
import { destinationsInputSchema, nearbyInputSchema } from "../schema";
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

describe("the corners of a range", () => {
  it("are in the north and the south of the center", () => {
    const { center, bounds } = rangeAround(TOKYO);
    expect(bounds.south).toBeLessThan(center.lat);
    expect(bounds.north).toBeGreaterThan(center.lat);
  });
});

describe("parseRange", () => {
  it("reads back what formatRange wrote", () => {
    const range = rangeAround(TOKYO);
    expect(parseRange(formatRange(range))).toEqual(range);
  });

  it("reads back the zoom of a map, and does without it", () => {
    const range = { ...rangeAround(TOKYO), zoom: 14.123 };
    expect(parseRange(formatRange(range))).toEqual(range);
    expect(parseRange("1,2,1,2,1,2")).not.toHaveProperty("zoom");
    expect(parseRange("1,2,1,2,1,2,0")?.zoom).toBe(0);
    expect(parseRange("1,2,1,2,1,2,24")?.zoom).toBe(24);
  });

  it("accepts the edges of the world", () => {
    expect(parseRange("90,180,-90,-180,90,180")).not.toBeNull();
    expect(parseRange("1,2,1,2,1,2")).not.toBeNull();
  });

  it.each([
    [undefined],
    [null],
    [35],
    [""],
    ["1,2,3,4,5"],
    ["1,2,1,2,1,2,3,4"],
    ["1,2,1,2,1,2,"],
    ["1,2,1,2,1,2,x"],
    ["1,2,1,2,1,2,-0.1"],
    ["1,2,1,2,1,2,24.1"],
    ["1,2,,4,5,6"],
    ["1,2, ,4,5,6"],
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

describe("rangeShown", () => {
  const edges = (south: number, west: number, north: number, east: number) => ({
    getSouth: () => south,
    getWest: () => west,
    getNorth: () => north,
    getEast: () => east,
  });

  it("takes what the map shows", () => {
    expect(
      rangeShown(
        { lat: 35.1234567, lng: 139 },
        edges(35, 138, 36, 140),
        14.12345,
      ),
    ).toEqual({
      center: { lat: 35.123457, lng: 139 },
      bounds: { south: 35, west: 138, north: 36, east: 140 },
      zoom: 14.123,
    });
  });

  it.each([
    [181, 179, 183, { center: -179, west: 179, east: -177 }],
    [-181, -183, -179, { center: 179, west: 177, east: -179 }],
    [540, 539, 541, { center: -180, west: 179, east: -179 }],
  ])("wraps the longitude %d", (lng, west, east, expected) => {
    const range = rangeShown({ lat: 0, lng }, edges(-1, west, 1, east), 9);
    expect(range.center.lng).toBe(expected.center);
    expect(range.bounds).toMatchObject({
      west: expected.west,
      east: expected.east,
    });
    expect(parseRange(formatRange(range))).toEqual(range);
  });

  it("holds every longitude when the map shows the whole world", () => {
    expect(
      rangeShown({ lat: 0, lng: 10 }, edges(-85, -200, 85, 200), 1).bounds,
    ).toMatchObject({ west: -180, east: 180 });
    expect(
      rangeShown({ lat: 0, lng: 10 }, edges(-85, -170, 85, 190), 1).bounds,
    ).toMatchObject({ west: -180, east: 180 });
  });
});

describe("validateExploreSearch", () => {
  it("keeps what was shared, also when there was no URL in it", () => {
    expect(validateExploreSearch({ add: "https://a.example" })).toEqual({
      add: "https://a.example",
    });
    expect(validateExploreSearch({ add: "" })).toEqual({ add: "" });
    expect(validateExploreSearch({ add: 1 })).toEqual({});
  });

  const range = formatRange(rangeAround(TOKYO));

  it("keeps the range, the categories and the view", () => {
    expect(
      validateExploreSearch({ range, categories: "food,cafe", view: "list" }),
    ).toEqual({ range, categories: "cafe,food", view: "list" });
  });

  it("drops what is not valid, and the default view", () => {
    expect(
      validateExploreSearch({
        range: "somewhere",
        categories: "nothing",
        view: "map",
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

describe("validateExploreSearch for the place of a range", () => {
  const range = formatRange(rangeAround(TOKYO));

  it.each([
    ["六角通", "六角通"],
    // The router reads digits as a number.
    [109, "109"],
    ["長".repeat(101), "長".repeat(100)],
  ])("keeps %s", (place, kept) => {
    expect(validateExploreSearch({ range, place })).toEqual({
      range,
      place: kept,
    });
  });

  it("drops what is not a name, and a name without a range", () => {
    expect(validateExploreSearch({ range, place: { a: 1 } })).toEqual({
      range,
    });
    expect(validateExploreSearch({ range, place: "" })).toEqual({ range });
    expect(validateExploreSearch({ place: "六角通" })).toEqual({});
  });
});

describe("destinationsInputSchema", () => {
  it("limits the length of the text", () => {
    const accepts = (length: number) =>
      destinationsInputSchema.safeParse({ query: "a".repeat(length) }).success;
    expect([accepts(100), accepts(101)]).toEqual([true, false]);
  });

  it.each([
    [{ lat: 90, lng: -180 }, true],
    [{ lat: 90.1, lng: 0 }, false],
    [{ lat: 0, lng: 180.1 }, false],
    [{ lat: 0 }, false],
    [null, true],
  ])("takes %o as where the user looks: %s", (near, valid) => {
    expect(
      destinationsInputSchema.safeParse({ query: "a", near }).success,
    ).toBe(valid);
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

describe("rangeOver", () => {
  const holds = ({ bounds }: Range, { lat, lng }: Location) =>
    lat > bounds.south &&
    lat < bounds.north &&
    (bounds.west <= bounds.east
      ? lng > bounds.west && lng < bounds.east
      : lng > bounds.west || lng < bounds.east);

  it("is centered on a single location, and not as close as the map can go", () => {
    const { center, bounds } = rangeOver([{ lat: 35, lng: 135 }]);
    expect(center).toEqual({ lat: 35, lng: 135 });
    expect((bounds.north - bounds.south) * 111_195).toBeCloseTo(600, -1);
  });

  it.each([
    ["near each other", [35, 135], [35.01, 135.02], [35.005, 135.01]],
    ["on both sides of the 180th meridian", [0, 179], [1, -179], [0, 178]],
    ["far apart", [-60, -100], [60, 20], [0, 100]],
  ])("holds locations that are %s, with room around them", (_, ...places) => {
    const locations = places.map((place) => {
      const [lat, lng] = place as [number, number];
      return { lat, lng };
    });
    const range = rangeOver(locations as [Location, ...Location[]]);
    for (const location of locations) {
      expect(holds(range, location)).toBe(true);
    }
    expect(parseRange(formatRange(range))).toEqual(range);
  });

  it("takes the short way over the 180th meridian", () => {
    const { center, bounds } = rangeOver([
      { lat: 0, lng: 179 },
      { lat: 0, lng: -179 },
    ]);
    expect(Math.abs(center.lng)).toBe(180);
    expect(bounds.west).toBeCloseTo(178.5);
    expect(bounds.east).toBeCloseTo(-178.5);
  });
});
