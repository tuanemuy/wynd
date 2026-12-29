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

/** Of a degree. The strips from west to east are about 550 m high. */
export const STRIPS_PER_DEGREE = 200;

/** An index leads by strip and longitude to what is near a point. */
export const latStrip = ({ lat }: Readonly<{ lat: SQLiteColumn }>) =>
  sql`CAST(${lat} * ${sql.raw(`${STRIPS_PER_DEGREE}`)} AS INTEGER)`;
