import { err, ok, type Result } from "@repo/core/lib/result";

declare const geoBrand: unique symbol;

export type GeoPoint = Readonly<{ lat: number; lng: number }> & {
  readonly [geoBrand]: "GeoPoint";
};

/** `west > east` means the bounds cross the 180th meridian. */
export type GeoBounds = Readonly<{
  south: number;
  west: number;
  north: number;
  east: number;
}> & { readonly [geoBrand]: "GeoBounds" };

export type Circle = Readonly<{ center: GeoPoint; radiusMeters: number }> & {
  readonly [geoBrand]: "Circle";
};

export type InvalidGeoPoint = Readonly<{ kind: "InvalidGeoPoint" }>;
export type InvalidGeoBounds = Readonly<{ kind: "InvalidGeoBounds" }>;
export type InvalidCircle = Readonly<{ kind: "InvalidCircle" }>;

export const EARTH_RADIUS_METERS = 6_371_008.8;

const MIN_RADIUS_METERS = 100;
const MAX_RADIUS_METERS = 5000;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

const isLat = (value: number) => value >= -90 && value <= 90;
const isLng = (value: number) => value >= -180 && value <= 180;

export const GeoPoint = {
  create: ({
    lat,
    lng,
  }: {
    lat: number;
    lng: number;
  }): Result<GeoPoint, InvalidGeoPoint> =>
    isLat(lat) && isLng(lng)
      ? ok({ lat, lng } as GeoPoint)
      : err({ kind: "InvalidGeoPoint" }),

  /** The great-circle distance in meters. */
  distance: (a: GeoPoint, b: GeoPoint): number => {
    const haversine =
      Math.sin(radians(b.lat - a.lat) / 2) ** 2 +
      Math.cos(radians(a.lat)) *
        Math.cos(radians(b.lat)) *
        Math.sin(radians(b.lng - a.lng) / 2) ** 2;
    return (
      2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(Math.min(1, haversine)))
    );
  },
};

export const GeoBounds = {
  create: ({
    south,
    west,
    north,
    east,
  }: {
    south: number;
    west: number;
    north: number;
    east: number;
  }): Result<GeoBounds, InvalidGeoBounds> =>
    isLat(south) && isLat(north) && south <= north && isLng(west) && isLng(east)
      ? ok({ south, west, north, east } as GeoBounds)
      : err({ kind: "InvalidGeoBounds" }),
};

export const Circle = {
  create: ({
    center,
    radiusMeters,
  }: {
    center: GeoPoint;
    radiusMeters: number;
  }): Result<Circle, InvalidCircle> =>
    Number.isInteger(radiusMeters) &&
    radiusMeters >= MIN_RADIUS_METERS &&
    radiusMeters <= MAX_RADIUS_METERS
      ? ok({ center, radiusMeters } as Circle)
      : err({ kind: "InvalidCircle" }),
};
