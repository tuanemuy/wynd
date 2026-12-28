/** The part of the world the nearby screen shows the stores of. */
export type Range = Readonly<{
  center: Readonly<{ lat: number; lng: number }>;
  /** `west > east` means that it crosses the 180th meridian. */
  bounds: Readonly<{
    south: number;
    west: number;
    north: number;
    east: number;
  }>;
}>;

const DEFAULT_RADIUS_METERS = 1000;
/** Along a meridian. */
const METERS_PER_DEGREE = 111_195;

/** About a meter. */
const DECIMALS = 5;

const round = (value: number) => Number(value.toFixed(DECIMALS));
const clampLat = (lat: number) => Math.min(90, Math.max(-90, lat));
const wrapLng = (lng: number) =>
  lng < -180 ? lng + 360 : lng > 180 ? lng - 360 : lng;

/** The square that holds the circle of the default radius around a point. */
export function rangeAround({ lat, lng }: Range["center"]): Range {
  const latSpan = DEFAULT_RADIUS_METERS / METERS_PER_DEGREE;
  const lngSpan = latSpan / Math.cos((lat * Math.PI) / 180);
  const everyLng = !(lngSpan < 180);
  return {
    center: { lat: round(lat), lng: round(lng) },
    bounds: {
      south: round(clampLat(lat - latSpan)),
      west: everyLng ? -180 : round(wrapLng(lng - lngSpan)),
      north: round(clampLat(lat + latSpan)),
      east: everyLng ? 180 : round(wrapLng(lng + lngSpan)),
    },
  };
}

export const formatRange = ({ center, bounds }: Range): string =>
  [
    center.lat,
    center.lng,
    bounds.south,
    bounds.west,
    bounds.north,
    bounds.east,
  ].join(",");

const isWithin = (value: number, limit: number) => Math.abs(value) <= limit;

/** Reads what `formatRange` wrote. `null` for anything else. */
export function parseRange(raw: unknown): Range | null {
  if (typeof raw !== "string") return null;
  const parts = raw.split(",");
  if (parts.length !== 6 || parts.some((part) => part.trim() === "")) {
    return null;
  }
  const [lat, lng, south, west, north, east] = parts.map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const valid =
    [lat, south, north].every((value) => isWithin(value, 90)) &&
    [lng, west, east].every((value) => isWithin(value, 180)) &&
    south <= north;
  return valid
    ? { center: { lat, lng }, bounds: { south, west, north, east } }
    : null;
}

/** Where a point is in a range, as fractions from its top left corner. */
export function positionIn(
  { south, west, north, east }: Range["bounds"],
  { lat, lng }: Range["center"],
): Readonly<{ x: number; y: number }> {
  const spanOf = (from: number, to: number) => (to - from + 360) % 360;
  const width = west === -180 && east === 180 ? 360 : spanOf(west, east);
  const height = north - south;
  return {
    x: width === 0 ? 0.5 : spanOf(west, lng) / width,
    y: height === 0 ? 0.5 : (north - lat) / height,
  };
}
