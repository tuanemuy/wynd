import type {
  LocationCandidate,
  PlaceDirectory,
} from "@repo/core/domain/store/ports/placeDirectory";
import { err, ok } from "@repo/core/lib/result";

/** Finds the locations whose label contains the query. */
export function createFakePlaceDirectory(
  locations: readonly LocationCandidate[] | "unavailable",
): PlaceDirectory {
  return {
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
