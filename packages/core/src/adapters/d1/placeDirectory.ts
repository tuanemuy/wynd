import type { D1Database } from "@cloudflare/workers-types";
import type { Logger } from "@repo/core/application/ports/logger";
import {
  type Circle,
  EARTH_RADIUS_METERS,
  GeoPoint,
} from "@repo/core/domain/shared/geo";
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
import {
  and,
  asc,
  between,
  desc,
  eq,
  getTableColumns,
  gt,
  inArray,
  lt,
  lte,
  or,
  type SQL,
  type SQLWrapper,
  sql,
} from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { z } from "zod";
import { distanceFrom, latStrip, STRIPS_PER_DEGREE } from "./distance";
import { joined } from "./joined";
import { AREA_ENDS, toLocationText } from "./locationText";
import { categoryOf } from "./placeCategory";
import {
  addressKey,
  enclosingKeys,
  isPartOfAddress,
  mentionsAddress,
  nameKey,
  prefectureOf,
} from "./placeText";
import { limitWithin } from "./repositories/limit";
import { valid } from "./repositories/rehydrate";
import { addresses, locations, places } from "./schema";
import { anyOf, boundTexts, searchTermsOf } from "./searchTerms";

/** Branches of a name farther away than this are not the ones a user means. */
const NEAR_METERS = 1000;
/** A name of more places than this says nothing about one of them. */
const MAX_MATCHES = 200;
const PAGE_SIZE = 20;
/**
 * How far an address may be. Where addresses are dense, the first circle has
 * one, and the many of the second one are not read.
 */
const ADDRESS_METERS = [100, 1000];

/** What is farther away is not where a user of the nearby screen is. */
const NEARBY_METERS = 30_000;
/** What a name ends with that is left out in a search. */
const SUFFIXES = {
  label: [...AREA_ENDS.label, "郡", "駅"],
  reading: [...AREA_ENDS.reading, "ぐん", "えき"],
};
/** Of a term that fits no name. */
const NO_RANK = 3;

const oneOf = (texts: readonly string[]) =>
  sql.raw(`(${texts.map((text) => `'${text}'`).join(", ")})`);

/** How a term fits a location: by what, and how well by the name. */
function fitOf(term: SQL) {
  const { kind, searchLabel, searchReading, searchArea, searchAddress } =
    locations;
  const has = (text: SQLWrapper, part = term) =>
    sql`instr(${text}, ${part}) > 0`;
  const isWithout = (suffixes: readonly string[], text: SQLWrapper) =>
    sql`(substr(${text}, 1, length(${term})) = ${term} AND substr(${text}, length(${term}) + 1) IN ${oneOf(suffixes)})`;
  const lineStart = sql`char(10) || ${term}`;
  const isArea = has(searchArea, sql`${lineStart} || char(10)`);
  const isAddress = anyOf([
    has(searchAddress, lineStart),
    has(searchAddress, sql`char(10) || ' ' || ${term} || char(10)`),
  ]);
  // The term leads from what the location is in to its name. That it holds the
  // start of the name is quick to tell, and spares most of the long texts.
  const reaches = sql`(instr(${term}, substr(${searchLabel}, 1, 1)) > 0 OR instr(${term}, '字') > 0)`;
  const leads = sql`(${reaches} AND ${isAddress} AND NOT ${has(searchArea, lineStart)})`;
  const isSame = anyOf([
    sql`${term} IN (${searchLabel}, ${searchReading})`,
    sql`(${kind} <> 'area' AND ${anyOf([
      isWithout(SUFFIXES.label, searchLabel),
      isWithout(SUFFIXES.reading, searchReading),
    ])})`,
    sql`(${leads} AND substr(${term}, -length(${searchLabel})) = ${searchLabel})`,
  ]);
  const isStart = anyOf([
    leads,
    ...[searchLabel, searchReading].map(
      (text) => sql`instr(${text}, ${term}) = 1`,
    ),
  ]);
  const inName = anyOf([has(searchLabel), has(searchReading)]);
  return {
    found: anyOf([inName, isArea, leads]),
    rank: sql`CASE WHEN ${isSame} THEN 0 WHEN ${isStart} THEN 1 WHEN ${inName} THEN 2 ELSE ${NO_RANK} END`,
  };
}

const degreesOf = (meters: number) =>
  (meters / EARTH_RADIUS_METERS) * (180 / Math.PI);
/** For a range a bit wider than a circle, whose edge the arithmetic may miss. */
const MARGIN = 1e-6;

type Position = Readonly<{ lat: number; id: string }>;
const tokenOf = ({ lat, id }: Position) => `${lat}_${id}`;

function positionOf(token: string): Position {
  const [, lat, id] = /^(-?\d+(?:\.\d+)?(?:e-\d+)?)_(.+)$/s.exec(token) ?? [];
  if (lat === undefined || id === undefined) {
    throw new Error("The token is not one of a search");
  }
  return { lat: Number(lat), id };
}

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
  const search = async (text: string, near: GeoPoint | null, limit: number) => {
    const terms = boundTexts(searchTermsOf(text));
    const fits = terms.columns.map(fitOf);
    const rank = sql`min(${sql.join(
      [...fits.map(({ rank }) => rank), sql`${NO_RANK}`],
      sql`, `,
    )})`;
    const { kind } = locations;
    const large = inArray(kind, ["prefecture", "municipality"]);
    const fitting = db
      .select({
        ...getTableColumns(locations),
        rank: rank.as("rank"),
        size: sql`CASE WHEN ${large} THEN 0 WHEN ${eq(kind, "station")} THEN 1 ELSE 2 END`.as(
          "size",
        ),
        distance: (near ? distanceFrom(locations, near) : sql`0`).as(
          "distance",
        ),
      })
      .from(locations)
      .innerJoin(terms.row, sql`true`)
      .where(and(...fits.map(({ found }) => found), lt(rank, NO_RANK)))
      .as("fitting");
    const isNear = near ? sql`${fitting.distance} <= ${NEARBY_METERS}` : sql`0`;
    const numberOf = (column: SQLWrapper) =>
      sql`row_number() OVER (PARTITION BY ${fitting.rank}, ${column}, ${isNear} ORDER BY ${fitting.distance}, ${fitting.id})`;
    const number = numberOf(fitting.size);
    const isNearest = sql`${numberOf(fitting.kind)} = 1`;
    const isNoStationNear = sql`max(${isNear}) OVER (PARTITION BY ${fitting.rank}, ${fitting.size}) = 0`;
    // `NULL` where nothing large fits.
    const isLargeFar = sql`max(CASE WHEN ${fitting.size} = 0 THEN ${isNear} END) OVER (PARTITION BY ${fitting.rank}) = 0`;
    // What is large is meant from far away as well, if none is near, and then so
    // is the station of the name. The others and the stations take turns, so that
    // many of one name leave room for the station.
    const group = sql`CASE
      WHEN ${isNear} AND ${fitting.size} < 2 THEN ${fitting.size}
      WHEN ${fitting.size} = 0 AND ${isNearest} AND ${isLargeFar} THEN 2
      WHEN ${fitting.size} = 1 AND ${isNearest} AND ${isNoStationNear} AND ${isLargeFar} THEN 3
      WHEN ${isNear} THEN 4
      WHEN ${fitting.size} < 2 THEN 5
      ELSE 6 END`;
    return db
      .select()
      .from(fitting)
      .orderBy(asc(fitting.rank), asc(group), asc(number), asc(fitting.size))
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
    const possible = rows.filter(
      (row) => !typed || isPartOfAddress(typed, row.address),
    );
    const same = possible.filter((row) => row.addressKey === address);
    if (address && same.length > 0) return same.map(toMatch);
    if (rows.length > MAX_MATCHES) return [];
    // The name has to be the same, so the address may be incomplete.
    return possible.map(toMatch);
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

  /** From south to north, so that the index leads on from the last page. */
  const placesIn = (
    { center, radiusMeters }: Circle,
    after: Position | null,
  ) => {
    const reach = degreesOf(radiusMeters) + MARGIN;
    return db
      .select()
      .from(places)
      .where(
        and(
          between(
            places.lat,
            Math.max(center.lat - reach, after?.lat ?? -90),
            center.lat + reach,
          ),
          lte(distanceFrom(places, center), radiusMeters),
          after
            ? or(gt(places.lat, after.lat), gt(places.id, after.id))
            : undefined,
        ),
      )
      .orderBy(asc(places.lat), asc(places.id))
      .limit(PAGE_SIZE + 1);
  };

  const nearestAddress = (point: GeoPoint, meters: number) => {
    const reach = degreesOf(meters) + MARGIN;
    const { lat, lng } = point;
    const parallel = Math.cos((Math.PI / 180) * (Math.abs(lat) + reach));
    const width = parallel > 0 ? Math.min(reach / parallel, 360) : 360;
    const first = Math.trunc((lat - reach) * STRIPS_PER_DEGREE);
    const last = Math.trunc((lat + reach) * STRIPS_PER_DEGREE);
    const strips = Array.from(
      { length: last - first + 1 },
      (_, i) => first + i,
    );
    const distance = distanceFrom(addresses, point);
    return db
      .select({ address: addresses.address })
      .from(addresses)
      .where(
        and(
          inArray(latStrip(addresses), strips),
          between(addresses.lng, lng - width, lng + width),
          lte(distance, meters),
        ),
      )
      .orderBy(asc(distance), asc(addresses.id))
      .limit(1);
  };

  const addressNear = joined<GeoPoint, Address | null>(async (points) => {
    const found = new Map<GeoPoint, Address>();
    for (const meters of ADDRESS_METERS) {
      const left = [...new Set(points)].filter((point) => !found.has(point));
      const [first, ...others] = left.map((point) =>
        nearestAddress(point, meters),
      );
      if (!first) break;
      const answers = await db.batch([first, ...others]);
      for (const [i, point] of left.entries()) {
        const row = answers[i]?.[0];
        if (row) found.set(point, valid(Address.parse(row.address)));
      }
    }
    return (point) => found.get(point) ?? null;
  });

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
    searchLocations: async (query, near, limit) => {
      const count = limitWithin(limit, 10);
      const text = toLocationText(query);
      if (!text.trim()) return ok([]);
      try {
        const rows = await search(text, near, count);
        return ok(
          rows.map(({ label, kind, area, lat, lng, radiusMeters }) => ({
            label,
            kind,
            area,
            location: valid(GeoPoint.create({ lat, lng })),
            radiusMeters,
          })),
        );
      } catch (cause) {
        logger.error("Failed to search the locations", { cause });
        return err({ kind: "DirectoryUnavailable" });
      }
    },
    searchArea: async (area, pageToken) => {
      try {
        const after = pageToken === null ? null : positionOf(pageToken);
        const rows = await placesIn(area, after);
        const page = rows.slice(0, PAGE_SIZE);
        const last = page.at(-1);
        return ok({
          places: page.map(toMatch),
          nextPageToken: rows.length > PAGE_SIZE && last ? tokenOf(last) : null,
        });
      } catch (cause) {
        logger.error("Failed to search an area", { cause });
        return err({ kind: "DirectoryUnavailable" });
      }
    },
    addressNear: async (point) => {
      try {
        return ok(await addressNear(point));
      } catch (cause) {
        logger.error("Failed to find the address of a point", { cause });
        return err({ kind: "DirectoryUnavailable" });
      }
    },
  };
}
