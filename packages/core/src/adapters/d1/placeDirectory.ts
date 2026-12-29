import type { D1Database } from "@cloudflare/workers-types";
import type { Logger } from "@repo/core/application/ports/logger";
import { GeoPoint } from "@repo/core/domain/shared/geo";
import type {
  PlaceDirectory,
  PlaceHint,
  PlaceMatch,
} from "@repo/core/domain/store/ports/placeDirectory";
import {
  Address,
  type PlaceRef,
  StoreName,
} from "@repo/core/domain/store/valueObject";
import { err, ok } from "@repo/core/lib/result";
import { toSearchText } from "@repo/core/lib/searchText";
import { asc, desc, eq, gt, inArray, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { z } from "zod";
import { categoryOf } from "./placeCategory";
import {
  addressKey,
  enclosingKeys,
  isElsewhere,
  isPartOfAddress,
  mentionsAddress,
  nameKey,
  prefectureOf,
} from "./placeText";
import { limitWithin } from "./repositories/limit";
import { valid } from "./repositories/rehydrate";
import { addresses, locations, places } from "./schema";

/** Branches of a name farther away than this are not the ones a user means. */
const NEAR_METERS = 1000;
/** A name of more places than this says nothing about one of them. */
const MAX_MATCHES = 200;

function toMatch(row: typeof places.$inferSelect): PlaceMatch {
  const { id, name, address, lat, lng, type, links } = row;
  return {
    placeRef: id as PlaceRef,
    name: valid(StoreName.parse(name)),
    place: {
      address: valid(Address.parse(address)),
      location: valid(GeoPoint.create({ lat, lng })),
    },
    categoryHint: categoryOf(type),
    links: z.array(z.string()).parse(links),
  };
}

const onlyOne = <T>(items: readonly T[]): T | null =>
  items.length === 1 ? (items[0] ?? null) : null;

/** Tells places of one name apart by what else the hint says. */
function pick(
  matches: readonly PlaceMatch[],
  { text, near }: PlaceHint,
): PlaceMatch | null {
  if (matches.length <= 1) return onlyOne(matches);
  const named = matches.filter(({ place }) =>
    mentionsAddress(text ?? "", place.address),
  );
  if (named.length > 0) return onlyOne(named);
  return onlyOne(
    near
      ? matches.filter(
          ({ place }) => GeoPoint.distance(place.location, near) <= NEAR_METERS,
        )
      : [],
  );
}

/**
 * Searches the places, addresses and locations that `placeData.ts`,
 * `addressData.ts` and `locationData.ts` put into the database.
 */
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

  const findPlaces = async (hint: PlaceHint): Promise<PlaceMatch[]> => {
    const name = nameKey(hint.name ?? "");
    const typed = hint.address ?? "";
    const address = addressKey(typed);
    if (!name && !address) return [];
    const rows = await db
      .select()
      .from(places)
      .where(name ? eq(places.nameKey, name) : eq(places.addressKey, address))
      // Those of the whole address are among the ones that are read.
      .orderBy(desc(eq(places.addressKey, address)), asc(places.id))
      .limit(MAX_MATCHES + 1);
    const possible = rows.filter((row) => !isElsewhere(typed, row.address));
    const same = possible.filter((row) => row.addressKey === address);
    if (address && same.length > 0) return same.map(toMatch);
    if (rows.length > MAX_MATCHES) return [];
    // The name has to be the same, so the address may be incomplete.
    return possible
      .filter((row) => isPartOfAddress(address, row.addressKey))
      .map(toMatch);
  };

  const locate = async (address: string): Promise<GeoPoint | null> => {
    const keys = enclosingKeys(addressKey(address));
    const rows = await db
      .select()
      .from(addresses)
      .where(inArray(addresses.addressKey, keys))
      .orderBy(asc(addresses.id));
    const prefecture = prefectureOf(address);
    const fitting = keys
      .map((key) =>
        rows.filter(
          (row) =>
            row.addressKey === key &&
            (!prefecture || prefectureOf(row.address) === prefecture),
        ),
      )
      .find((found) => found.length > 0);
    const [first] = fitting ?? [];
    // Towns of the same name in several prefectures are not told apart.
    const sure = new Set(fitting?.map((row) => prefectureOf(row.address)));
    return first && sure.size === 1 ? valid(GeoPoint.create(first)) : null;
  };

  return {
    geocode: async (address) => {
      try {
        return ok(await locate(address));
      } catch (cause) {
        logger.error("Failed to geocode an address", { cause });
        return err({ kind: "DirectoryUnavailable" });
      }
    },
    lookup: async (hint) => {
      try {
        return ok(pick(await findPlaces(hint), hint));
      } catch (cause) {
        logger.error("Failed to look up a place", { cause });
        return err({ kind: "DirectoryUnavailable" });
      }
    },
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
