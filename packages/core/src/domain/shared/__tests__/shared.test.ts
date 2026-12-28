import { describe, expect, it } from "vitest";
import { Circle, GeoBounds, GeoPoint } from "../geo";
import { ReportId, StoreId, SurveyId, UserId } from "../id";
import { OneLineText } from "../oneLineText";

const invalid = (kind: string) => ({ ok: false, error: { kind } });
const valid = (value: unknown) => ({ ok: true, value });

describe("OneLineText.parse", () => {
  it.each([
    ["one character", "a", "a"],
    ["as many characters as allowed", "abcde", "abcde"],
    ["surrounding whitespace", "  a b \n", "a b"],
    ["full-width whitespace around", "\u3000あ\u3000", "あ"],
    [
      "characters outside the BMP, which count as one",
      "🍵🍵🍵🍵🍵",
      "🍵🍵🍵🍵🍵",
    ],
    ["a tab inside", "a\tb", "a\tb"],
    ["the limit after trimming", " abcde ", "abcde"],
    ["nothing", "", null],
    ["only whitespace", " \u3000\n\t", null],
  ])("accepts %s", (_, raw, value) => {
    expect(OneLineText.parse(raw, 5)).toEqual(valid(value));
  });

  it.each([
    ["one character too many", "abcdef"],
    ["one character too many outside the BMP", "🍵🍵🍵🍵🍵🍵"],
    ["LF", "a\nb"],
    ["CR", "a\rb"],
    ["CRLF", "a\r\nb"],
    ["VT", "a\vb"],
    ["FF", "a\fb"],
    ["NEL", "a\u0085b"],
    ["LS", "a\u2028b"],
    ["PS", "a\u2029b"],
  ])("refuses %s", (_, raw) => {
    expect(OneLineText.parse(raw, 5)).toEqual(invalid("InvalidOneLineText"));
  });
});

describe("GeoPoint.create", () => {
  it.each([
    [90, 180],
    [-90, -180],
    [0, 0],
  ])("accepts %d, %d", (lat, lng) => {
    expect(GeoPoint.create({ lat, lng })).toEqual(valid({ lat, lng }));
  });

  it.each([
    [90.000001, 0],
    [-90.000001, 0],
    [0, 180.000001],
    [0, -180.000001],
    [Number.NaN, 0],
    [0, Number.NaN],
    [Number.POSITIVE_INFINITY, 0],
    [0, Number.NEGATIVE_INFINITY],
  ])("refuses %d, %d", (lat, lng) => {
    expect(GeoPoint.create({ lat, lng })).toEqual(invalid("InvalidGeoPoint"));
  });
});

describe("GeoBounds.create", () => {
  const bounds = { south: 35, west: 139, north: 36, east: 140 };

  it.each([
    ["ordinary bounds", {}],
    ["a line", { north: 35 }],
    ["bounds across the 180th meridian", { west: 179, east: -179 }],
    ["the whole world", { south: -90, west: -180, north: 90, east: 180 }],
  ])("accepts %s", (_, change) => {
    const given = { ...bounds, ...change };
    expect(GeoBounds.create(given)).toEqual(valid(given));
  });

  it.each([
    ["a south above the north", { south: 36.000001 }],
    ["a south below -90", { south: -90.1 }],
    ["a north above 90", { north: 90.1 }],
    ["a west below -180", { west: -180.1 }],
    ["a west above 180", { west: 180.1 }],
    ["an east below -180", { east: -180.1 }],
    ["an east above 180", { east: 180.1 }],
    ["NaN", { east: Number.NaN }],
  ])("refuses %s", (_, change) => {
    expect(GeoBounds.create({ ...bounds, ...change })).toEqual(
      invalid("InvalidGeoBounds"),
    );
  });
});

describe("Circle.create", () => {
  const created = GeoPoint.create({ lat: 35.68, lng: 139.76 });
  if (!created.ok) throw new Error("Expected a point");
  const center = created.value;

  it.each([100, 101, 4999, 5000])("accepts a radius of %d", (radiusMeters) => {
    expect(Circle.create({ center, radiusMeters })).toEqual(
      valid({ center, radiusMeters }),
    );
  });

  it.each([
    99,
    5001,
    100.5,
    0,
    -100,
    Number.NaN,
    Number.POSITIVE_INFINITY,
  ])("refuses a radius of %d", (radiusMeters) => {
    expect(Circle.create({ center, radiusMeters })).toEqual(
      invalid("InvalidCircle"),
    );
  });
});

describe("ids", () => {
  it.each([
    ["StoreId", StoreId],
    ["UserId", UserId],
    ["ReportId", ReportId],
    ["SurveyId", SurveyId],
  ])("%s takes any string but an empty one", (name, id) => {
    expect(id.create("x")).toBe("x");
    expect(() => id.create("")).toThrow(`${name} must not be empty`);
  });
});

describe("GeoPoint.distance", () => {
  const point = (lat: number, lng: number) => {
    const created = GeoPoint.create({ lat, lng });
    if (!created.ok) throw new Error("invalid");
    return created.value;
  };

  it.each([
    [point(0, 0), point(0, 0), 0],
    [point(0, 0), point(1, 0), 111_195],
    [point(60, 10), point(60, 10.9), 50_037],
    [point(0, 179.5), point(0, -179.5), 111_195],
    [point(90, 0), point(-90, 0), 20_015_114],
  ])("measures along the sphere", (a, b, meters) => {
    expect(Math.round(GeoPoint.distance(a, b))).toBe(meters);
    expect(GeoPoint.distance(b, a)).toBe(GeoPoint.distance(a, b));
  });
});
