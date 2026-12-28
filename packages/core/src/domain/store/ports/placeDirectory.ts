import type { GeoPoint } from "@repo/core/domain/shared/geo";
import type { Result } from "@repo/core/lib/result";

export type LocationCandidate = Readonly<{
  label: string;
  kind: "area" | "station";
  location: GeoPoint;
}>;

/** The service cannot be reached, or refuses because of a limit. */
export type DirectoryUnavailable = Readonly<{ kind: "DirectoryUnavailable" }>;

/** The search of places. It only reads. */
export interface PlaceDirectory {
  /** Areas and stations, in an order of the service. `limit` is 1 to 10. */
  searchLocations(
    query: string,
    limit: number,
  ): Promise<Result<readonly LocationCandidate[], DirectoryUnavailable>>;
}
