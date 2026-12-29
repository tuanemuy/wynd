import { addressKey } from "@repo/core/adapters/d1/placeText";
import { GeoPoint } from "@repo/core/domain/shared/geo";
import type {
  LocationCandidate,
  PlaceDirectory,
  PlaceMatch,
} from "@repo/core/domain/store/ports/placeDirectory";
import { Address } from "@repo/core/domain/store/valueObject";
import { err, ok } from "@repo/core/lib/result";

/**
 * Finds the locations whose label contains the query, the place that alone has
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
    searchLocations: async (query, limit) => {
      if (!Number.isInteger(limit) || limit < 1 || limit > 10) {
        throw new Error(`Invalid limit: ${limit}`);
      }
      if (locations === "unavailable") {
        return err({ kind: "DirectoryUnavailable" });
      }
      return ok(
        locations.filter(({ label }) => label.includes(query)).slice(0, limit),
      );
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
