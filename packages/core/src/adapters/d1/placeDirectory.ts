import type { D1Database } from "@cloudflare/workers-types";
import type { Logger } from "@repo/core/application/ports/logger";
import { GeoPoint } from "@repo/core/domain/shared/geo";
import type { PlaceDirectory } from "@repo/core/domain/store/ports/placeDirectory";
import { err, ok } from "@repo/core/lib/result";
import { toSearchText } from "@repo/core/lib/searchText";
import { asc, gt, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { limitWithin } from "./repositories/limit";
import { valid } from "./repositories/rehydrate";
import { locations } from "./schema";

/** Searches the locations that `locationData.ts` puts into the database. */
export function createD1PlaceDirectory(
  d1: D1Database,
  logger: Logger,
): PlaceDirectory {
  const db = drizzle(d1);
  const search = async (query: string, limit: number) => {
    const { searchLabel, searchReading } = locations;
    const text = toSearchText(query);
    const inLabel = sql<number>`instr(${searchLabel}, ${text})`;
    const inReading = sql<number>`instr(${searchReading}, ${text})`;
    const rank = sql`CASE WHEN ${text} IN (${searchLabel}, ${searchReading}) THEN 0 WHEN ${inLabel} = 1 OR ${inReading} = 1 THEN 1 ELSE 2 END`;
    return db
      .select()
      .from(locations)
      .where(or(gt(inLabel, 0), gt(inReading, 0)))
      .orderBy(asc(rank), asc(locations.id))
      .limit(limit);
  };

  return {
    searchLocations: async (query, limit) => {
      const count = limitWithin(limit, 10);
      try {
        const rows = await search(query, count);
        return ok(
          rows.map(({ label, kind, lat, lng }) => ({
            label,
            kind,
            location: valid(GeoPoint.create({ lat, lng })),
          })),
        );
      } catch (cause) {
        logger.error("Failed to search the locations", { cause });
        return err({ kind: "DirectoryUnavailable" });
      }
    },
  };
}
