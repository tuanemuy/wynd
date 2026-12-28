export type Location = Readonly<{ lat: number; lng: number }>;

/** The part of the world the nearby screen shows the stores of. */
export type Range = Readonly<{
  center: Location;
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
  lng < -180 || lng > 180 ? ((((lng + 180) % 360) + 360) % 360) - 180 : lng;

/** The square that holds the circle of the default radius around a point. */
export function rangeAround({ lat, lng }: Location): Range {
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

/** The range that a map shows, whose longitudes go on past 180. */
export function rangeShown(
  center: Location,
  bounds: Readonly<{
    getSouth(): number;
    getWest(): number;
    getNorth(): number;
    getEast(): number;
  }>,
): Range {
  const [west, east] = [bounds.getWest(), bounds.getEast()];
  const everyLng = east - west >= 360;
  return {
    center: { lat: round(center.lat), lng: round(wrapLng(center.lng)) },
    bounds: {
      south: round(clampLat(bounds.getSouth())),
      west: everyLng ? -180 : round(wrapLng(west)),
      north: round(clampLat(bounds.getNorth())),
      east: everyLng ? 180 : round(wrapLng(east)),
    },
  };
}
