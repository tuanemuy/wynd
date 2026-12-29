import {
  EARTH_RADIUS_METERS,
  type GeoPoint,
} from "@repo/core/domain/shared/geo";
import { sql } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";

/**
 * The great-circle distance of `GeoPoint.distance`. It is rounded to a
 * micrometer, below which only the arithmetic makes equal distances differ.
 */
export const distanceFrom = (
  columns: Readonly<{ lat: SQLiteColumn; lng: SQLiteColumn }>,
  { lat, lng }: GeoPoint,
) => {
  const haversine = sql`pow(sin(radians(${columns.lat} - ${lat}) / 2), 2) + cos(radians(${columns.lat})) * cos(radians(${lat})) * pow(sin(radians(${columns.lng} - ${lng}) / 2), 2)`;
  return sql`round(${2 * EARTH_RADIUS_METERS} * asin(sqrt(min(1, ${haversine}))), 6)`;
};
