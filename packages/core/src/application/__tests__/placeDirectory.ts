import { addressKey } from "@repo/core/adapters/d1/placeText";
import { GeoPoint } from "@repo/core/domain/shared/geo";
import type {
  LocationCandidate,
  PlaceDirectory,
  PlaceMatch,
} from "@repo/core/domain/store/ports/placeDirectory";
import { Address } from "@repo/core/domain/store/valueObject";
import { err, ok } from "@repo/core/lib/result";

const SUFFIX = /[都道府県郡市区町村駅]$/;
const AREA =
  /^(東京都|北海道|京都府|大阪府|.{2,3}県)?(.+郡)?(.+市(?=[^市]))?(.*)$/;
/** `長野県`, `北佐久郡` and `軽井沢町` of `長野県北佐久郡軽井沢町`. */
export const areaParts = (area: string) =>
  (AREA.exec(area) ?? []).slice(1).filter((part) => part);

const withoutOptional = (parts: readonly string[]) =>
  parts.filter(
    (part, i) =>
      !part.endsWith("郡") &&
      !(part.endsWith("区") && parts[i - 1]?.endsWith("市")),
  );

/** The parts in a row that `isTaken` takes, from each one on. */
const rowsOf = (area: string, isTaken: (isWhole: boolean) => boolean) =>
  [areaParts(area), withoutOptional(areaParts(area))].flatMap((parts) =>
    parts.flatMap((_, start) =>
      parts
        .map((_, last) => parts.slice(start, last + 1))
        .filter((_, last) => last >= start && isTaken(!parts[last + 1])),
    ),
  );
const END = /[都道府県市区町村]$/;
/** As they are, and with the end of any part left out. */
const waysOf = (parts: readonly string[]) =>
  parts.reduce(
    (starts, part) =>
      starts.flatMap((start) => [start + part, start + part.replace(END, "")]),
    [""],
  );

const sameKe = (text: string) => text.replaceAll("ヶ", "ケ");

/** 0 to 2 for a fit by the name, 3 for one by what it is in, `null` for none. */
function fitOf(location: LocationCandidate, term: string): number | null {
  const { kind } = location;
  const area = sameKe(location.area);
  const within = rowsOf(area, () => true).flatMap(waysOf);
  const before = rowsOf(area, (isWhole) => isWhole || kind === "station");
  const written = sameKe(location.label).replaceAll("大字", "");
  const label = written.replace(/^字/, "");
  const isIn = within.includes(term);
  const names = [label, written];
  const shortNames =
    kind === "municipality" ? names.flatMap((name) => waysOf([name])) : names;
  const leads =
    !within.some((each) => each.startsWith(term)) &&
    [[], ...before].some(
      (parts) =>
        names.some((name) => `${parts.join("")}${name}`.startsWith(term)) ||
        waysOf(parts).some(
          (way) =>
            way !== parts.join("") &&
            shortNames.some((name) => `${way}${name}` === term),
        ),
    );
  const isSame =
    label === term ||
    (kind !== "area" && label.replace(SUFFIX, "") === term) ||
    (leads && term.endsWith(label));
  if (isSame) return 0;
  if (leads || label.startsWith(term)) return 1;
  if (label.includes(term)) return 2;
  return isIn ? 3 : null;
}

const sizeOf = ({ kind }: LocationCandidate) =>
  kind === "station" ? 1 : kind === "area" ? 2 : 0;

type Standing = Readonly<{
  size: number;
  isNear: boolean;
  /** Of its kind, among the near or the far ones. */
  isNearest: boolean;
  isStationNear: boolean;
  /** A prefecture or a municipality fits, and none that is near. */
  isLargeFar: boolean;
}>;

function groupOf(standing: Standing): number {
  const { size, isNear, isNearest, isStationNear, isLargeFar } = standing;
  if (isNear && size < 2) return size;
  if (size === 0 && isNearest && isLargeFar) return 2;
  if (size === 1 && isNearest && !isStationNear && isLargeFar) return 3;
  if (isNear) return 4;
  return size < 2 ? 5 : 6;
}

/** In the order of `PlaceDirectory.searchLocations`. */
function findLocations(
  locations: readonly LocationCandidate[],
  query: string,
  near: GeoPoint | null,
): LocationCandidate[] {
  const terms = sameKe(query).replaceAll("大字", "").trim().split(/\s+/);
  if (!terms[0]) return [];
  const counts = new Map<string, number>();
  const count = (key: string) => {
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return counts.get(key) ?? 0;
  };
  return locations
    .flatMap((location) => {
      const fits = terms.flatMap((term) => fitOf(location, term) ?? []);
      const rank = Math.min(...fits);
      if (fits.length < terms.length || rank > 2) return [];
      const distance = near ? GeoPoint.distance(location.location, near) : 0;
      return [{ location, rank, size: sizeOf(location), distance }];
    })
    .sort((a, b) => a.distance - b.distance)
    .map(({ location, rank, size, distance }, _, all) => {
      const isNear = near !== null && distance <= 30_000;
      const number = count(`${rank}/${size}/${isNear}`);
      const group = groupOf({
        size,
        isNear,
        isNearest: count(`${rank}/${location.kind}/${isNear}`) === 1,
        isStationNear: counts.has(`${rank}/1/true`),
        isLargeFar:
          !counts.has(`${rank}/0/true`) &&
          all.some((other) => other.rank === rank && other.size === 0),
      });
      const order = [rank, group, number, size];
      return { location, order };
    })
    .sort((a, b) => {
      const at = a.order.findIndex((value, i) => value !== b.order[i]);
      return (a.order[at] ?? 0) - (b.order[at] ?? 0);
    })
    .map(({ location }) => location);
}

/**
 * Finds the locations by their labels and areas, the place that alone has
 * exactly the name and the address of the hint, and the given addresses, however they
 * are written. The
 * token of `searchArea` is where the next page starts.
 */
export function createFakePlaceDirectory(
  locations: readonly LocationCandidate[] | "unavailable",
  places: readonly PlaceMatch[] = [],
  addresses: Readonly<Record<string, GeoPoint>> = {},
): PlaceDirectory {
  return {
    geocode: async (address) =>
      locations === "unavailable"
        ? err({ kind: "DirectoryUnavailable" })
        : ok(
            Object.entries(addresses).find(
              ([known]) => addressKey(known) === addressKey(address),
            )?.[1] ?? null,
          ),
    lookup: async ({ name, address }) => {
      if (locations === "unavailable") {
        return err({ kind: "DirectoryUnavailable" });
      }
      if (name === null && address === null) return ok(null);
      const [match, ...others] = places.filter(
        (place) =>
          (name === null || place.name === name) &&
          (address === null || place.place.address === address),
      );
      return ok(match && others.length === 0 ? match : null);
    },
    searchLocations: async (query, near, limit) => {
      if (!Number.isInteger(limit) || limit < 1 || limit > 10) {
        throw new Error(`Invalid limit: ${limit}`);
      }
      if (locations === "unavailable") {
        return err({ kind: "DirectoryUnavailable" });
      }
      return ok(findLocations(locations, query, near).slice(0, limit));
    },
    searchArea: async ({ center, radiusMeters }, pageToken) => {
      const start = Number(pageToken ?? 0);
      if (locations === "unavailable" || !Number.isInteger(start)) {
        return err({ kind: "DirectoryUnavailable" });
      }
      const inArea = places.filter(
        ({ place }) =>
          GeoPoint.distance(center, place.location) <= radiusMeters,
      );
      const end = start + 20;
      return ok({
        places: inArea.slice(start, end),
        nextPageToken: end < inArea.length ? String(end) : null,
      });
    },
    addressNear: async (point) => {
      if (locations === "unavailable") {
        return err({ kind: "DirectoryUnavailable" });
      }
      const [nearest] = Object.entries(addresses)
        .map(([address, location]) => ({
          address,
          distance: GeoPoint.distance(point, location),
        }))
        .filter(({ distance }) => distance <= 1000)
        .sort((a, b) => a.distance - b.distance);
      const address = nearest && Address.parse(nearest.address);
      return ok(address?.ok ? address.value : null);
    },
  };
}
