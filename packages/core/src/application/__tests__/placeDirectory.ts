import { addressKey } from "@repo/core/adapters/d1/placeText";
import { GeoPoint } from "@repo/core/domain/shared/geo";
import type {
  LocationCandidate,
  PlaceDirectory,
  PlaceMatch,
} from "@repo/core/domain/store/ports/placeDirectory";
import { Address } from "@repo/core/domain/store/valueObject";
import { err, ok } from "@repo/core/lib/result";

const UNIT = /[都道府県郡市区町村駅]$/;

/** 0 to 2 for a fit by the name, 3 for one by what it is in, `null` for none. */
function fitOf(
  { kind, label, area }: LocationCandidate,
  term: string,
): number | null {
  const leads =
    !area.includes(term) &&
    !label.includes(term) &&
    [area, area.slice(0, -1)].some((start) => {
      const at = `${start}${label}`.indexOf(term);
      return at === 0 || (at > 0 && UNIT.test(start.slice(0, at)));
    });
  const isSame =
    label === term ||
    (kind !== "area" && label.replace(UNIT, "") === term) ||
    (leads && term.endsWith(label));
  if (isSame) return 0;
  if (leads || label.startsWith(term)) return 1;
  if (label.includes(term)) return 2;
  return area.includes(term) ? 3 : null;
}

function groupOf({ kind }: LocationCandidate, distance: number | null): number {
  if (kind === "prefecture" || kind === "municipality") return 0;
  const isFar = distance !== null && distance > 30_000;
  return (kind === "station" ? 1 : 2) + (isFar ? 2 : 0);
}

/** In the order of `PlaceDirectory.searchLocations`. */
function findLocations(
  locations: readonly LocationCandidate[],
  query: string,
  near: GeoPoint | null,
): LocationCandidate[] {
  const terms = query.trim().split(/\s+/);
  return locations
    .flatMap((location) => {
      const fits = terms.flatMap((term) => fitOf(location, term) ?? []);
      const rank = Math.min(...fits);
      if (fits.length < terms.length || rank > 2) return [];
      const distance = near && GeoPoint.distance(location.location, near);
      return [{ location, rank, group: groupOf(location, distance), distance }];
    })
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        a.group - b.group ||
        (a.distance ?? 0) - (b.distance ?? 0),
    )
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
