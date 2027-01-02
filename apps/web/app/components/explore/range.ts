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
  /**
   * Of the map that the range was taken from, which shows it again with its
   * center. A range that was not taken from a map has none, and is fitted.
   */
  zoom?: number;
}>;

const DEFAULT_RADIUS_METERS = 1000;
/** Along a meridian. */
const METERS_PER_DEGREE = 111_195;

/** About a meter. */
const DECIMALS = 5;
/** A tenth of that: less than a pixel where the map is closest. */
const SHOWN_CENTER_DECIMALS = 6;
const ZOOM_DECIMALS = 3;
const MAX_ZOOM = 24;

const round = (value: number, decimals = DECIMALS) =>
  Number(value.toFixed(decimals));
const clampLat = (lat: number) => Math.min(90, Math.max(-90, lat));
const wrapLng = (lng: number) =>
  lng < -180 || lng > 180 ? ((((lng + 180) % 360) + 360) % 360) - 180 : lng;

/** The square that holds the circle around a point. */
export function rangeAround(
  { lat, lng }: Location,
  radiusMeters = DEFAULT_RADIUS_METERS,
): Range {
  const latSpan = radiusMeters / METERS_PER_DEGREE;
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

const FIT_RADIUS_METERS = 300;
/** Of the span, on each side. */
const FIT_MARGIN = 0.25;

/** A range that holds all of the locations, with room around them. */
export function rangeOver(
  locations: readonly [Location, ...Location[]],
): Range {
  const lats = locations.map(({ lat }) => lat);
  const [south, north] = [Math.min(...lats), Math.max(...lats)];
  const lat = (south + north) / 2;

  // The widest gap between neighbors is what the range leaves out.
  const lngs = locations.map(({ lng }) => lng).sort((a, b) => a - b);
  const arcs = lngs.map((west, index) => {
    const previous = lngs[index - 1] ?? (lngs.at(-1) ?? west) - 360;
    return { west, gap: west - previous };
  });
  const { west, gap } = arcs.reduce((widest, arc) =>
    arc.gap > widest.gap ? arc : widest,
  );
  const lngSpan = 360 - gap;

  const latRadius = Math.max(
    (north - south) * (0.5 + FIT_MARGIN),
    FIT_RADIUS_METERS / METERS_PER_DEGREE,
  );
  const lngRadius = Math.max(
    lngSpan * (0.5 + FIT_MARGIN),
    FIT_RADIUS_METERS / METERS_PER_DEGREE / Math.cos((lat * Math.PI) / 180),
  );
  const lng = west + lngSpan / 2;
  const everyLng = !(lngRadius < 180);
  return {
    center: { lat: round(lat), lng: round(wrapLng(lng)) },
    bounds: {
      south: round(clampLat(lat - latRadius)),
      west: everyLng ? -180 : round(wrapLng(lng - lngRadius)),
      north: round(clampLat(lat + latRadius)),
      east: everyLng ? 180 : round(wrapLng(lng + lngRadius)),
    },
  };
}

export const formatRange = ({ center, bounds, zoom }: Range): string =>
  [
    center.lat,
    center.lng,
    bounds.south,
    bounds.west,
    bounds.north,
    bounds.east,
    ...(zoom === undefined ? [] : [zoom]),
  ].join(",");

const isWithin = (value: number, limit: number) => Math.abs(value) <= limit;

export const isLocation = ({ lat, lng }: Location): boolean =>
  isWithin(lat, 90) && isWithin(lng, 180);

/** Reads what `formatRange` wrote. `null` for anything else. */
export function parseRange(raw: unknown): Range | null {
  if (typeof raw !== "string") return null;
  const parts = raw.split(",");
  if (
    (parts.length !== 6 && parts.length !== 7) ||
    parts.some((part) => part.trim() === "")
  ) {
    return null;
  }
  const [lat, lng, south, west, north, east, zoom] = parts.map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
    number | undefined,
  ];
  const valid =
    [lat, south, north].every((value) => isWithin(value, 90)) &&
    [lng, west, east].every((value) => isWithin(value, 180)) &&
    south <= north &&
    (zoom === undefined || (zoom >= 0 && zoom <= MAX_ZOOM));
  if (!valid) return null;
  const range = { center: { lat, lng }, bounds: { south, west, north, east } };
  return zoom === undefined ? range : { ...range, zoom };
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
  zoom: number,
): Range {
  const [west, east] = [bounds.getWest(), bounds.getEast()];
  const everyLng = east - west >= 360;
  return {
    center: {
      lat: round(center.lat, SHOWN_CENTER_DECIMALS),
      lng: round(wrapLng(center.lng), SHOWN_CENTER_DECIMALS),
    },
    bounds: {
      south: round(clampLat(bounds.getSouth())),
      west: everyLng ? -180 : round(wrapLng(west)),
      north: round(clampLat(bounds.getNorth())),
      east: everyLng ? 180 : round(wrapLng(east)),
    },
    zoom: round(zoom, ZOOM_DECIMALS),
  };
}
