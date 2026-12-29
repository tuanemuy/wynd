import type { GeoPoint } from "@repo/core/domain/shared/geo";
import type {
  LocationCandidate,
  PlaceDirectory,
  PlaceMatch,
} from "@repo/core/domain/store/ports/placeDirectory";
import { err, ok } from "@repo/core/lib/result";

/**
 * Finds the locations whose label contains the query, the place that alone has
 * exactly the name and the address of the hint, and the given addresses.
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
        : ok(addresses[address] ?? null),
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
  };
}
