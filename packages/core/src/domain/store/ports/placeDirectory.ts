import type { Circle, GeoPoint } from "@repo/core/domain/shared/geo";
import type { Result } from "@repo/core/lib/result";
import type {
  Address,
  Category,
  Place,
  PlaceRef,
  StoreName,
} from "../valueObject";

export type LocationCandidate = Readonly<{
  label: string;
  kind: "area" | "station";
  location: GeoPoint;
}>;

export type PlaceHint = Readonly<{
  name: string | null;
  address: string | null;
  /** Only helps to tell matches apart. */
  text: string | null;
  near: GeoPoint | null;
}>;

export type PlaceMatch = Readonly<{
  placeRef: PlaceRef;
  name: StoreName;
  place: Place;
  /** `null`, not `"other"`, when the kind of the place fits no category. */
  categoryHint: Category | null;
  /** The sites and accounts that the directory knows for the place. */
  links: readonly string[];
}>;

export type PlacePage = Readonly<{
  places: readonly PlaceMatch[];
  /** `null` when there are no more. */
  nextPageToken: string | null;
}>;

/** The service cannot be reached, or refuses because of a limit. */
export type DirectoryUnavailable = Readonly<{ kind: "DirectoryUnavailable" }>;

/** The search of places. It only reads. */
export interface PlaceDirectory {
  /**
   * The place that the hint points to. `null` unless exactly one is certain,
   * and always `null` without a name and an address.
   */
  lookup(
    hint: PlaceHint,
  ): Promise<Result<PlaceMatch | null, DirectoryUnavailable>>;
  /** Where the address is. `null` when it is not found. */
  geocode(
    address: Address,
  ): Promise<Result<GeoPoint | null, DirectoryUnavailable>>;
  /** Areas and stations, in an order of the service. `limit` is 1 to 10. */
  searchLocations(
    query: string,
    limit: number,
  ): Promise<Result<readonly LocationCandidate[], DirectoryUnavailable>>;
  /**
   * The places in the area, up to 20 at a time. A token is good for at least 5
   * minutes, and one that no longer is makes the directory unavailable.
   */
  searchArea(
    area: Circle,
    pageToken: string | null,
  ): Promise<Result<PlacePage, DirectoryUnavailable>>;
  /** The nearest address within 1 km. `null` when there is none. */
  addressNear(
    point: GeoPoint,
  ): Promise<Result<Address | null, DirectoryUnavailable>>;
}
