import type { StoreId } from "@repo/core/domain/shared/id";
import type { PublishedStore } from "@repo/core/domain/store/entity";
import type { LocationCandidate } from "@repo/core/domain/store/ports/placeDirectory";
import type { Category } from "@repo/core/domain/store/valueObject";
import type { ServiceArgs } from "../types";

const CANDIDATES_LIMIT = 5;

export type SearchDestinationsInput = Readonly<{ query: string }>;

type Location = Readonly<{ lat: number; lng: number }>;

export type LocationDestination = Readonly<{
  label: string;
  kind: LocationCandidate["kind"];
  location: Location;
}>;

export type StoreDestination = Readonly<{
  id: StoreId;
  name: string;
  category: Category;
  address: string;
  location: Location;
}>;

export type SearchDestinationsResult = Readonly<{
  locations:
    | Readonly<{ kind: "Found"; candidates: readonly LocationDestination[] }>
    | Readonly<{ kind: "LocationsUnavailable" }>;
  stores: readonly StoreDestination[];
}>;

const toLocation = ({ lat, lng }: Location): Location => ({ lat, lng });

const toStoreDestination = (store: PublishedStore): StoreDestination => ({
  id: store.id,
  name: store.name,
  category: store.category,
  address: store.place.address,
  location: toLocation(store.place.location),
});

export async function searchDestinations({
  container: { places, repositories },
  input,
}: ServiceArgs<SearchDestinationsInput>): Promise<SearchDestinationsResult> {
  const query = input.query.trim();
  if (query === "") {
    return { locations: { kind: "Found", candidates: [] }, stores: [] };
  }
  const [locations, stores] = await Promise.all([
    places.searchLocations(query, CANDIDATES_LIMIT),
    repositories.stores.searchListedByName(query, CANDIDATES_LIMIT),
  ]);
  return {
    locations: locations.ok
      ? {
          kind: "Found",
          candidates: locations.value.map(({ label, kind, location }) => ({
            label,
            kind,
            location: toLocation(location),
          })),
        }
      : { kind: "LocationsUnavailable" },
    stores: stores.map(toStoreDestination),
  };
}
