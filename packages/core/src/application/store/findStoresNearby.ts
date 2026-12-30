import { type GeoBounds, GeoPoint } from "@repo/core/domain/shared/geo";
import type { StoreId } from "@repo/core/domain/shared/id";
import type { PublishedStore } from "@repo/core/domain/store/entity";
import type { ImageStorage } from "@repo/core/domain/store/ports/imageStorage";
import type { Category } from "@repo/core/domain/store/valueObject";
import type { ServiceArgs } from "../types";
import { imageUrls } from "./imageUrls";

export const NEARBY_STORES_LIMIT = 300;

export type FindStoresNearbyInput = Readonly<{
  bounds: GeoBounds;
  center: GeoPoint;
  /** `null` stands for every category. */
  categories: readonly Category[] | null;
}>;

export type NearbyStore = Readonly<{
  id: StoreId;
  name: string;
  category: Category;
  iconUrl: string | null;
  photoUrl: string | null;
  /** Whether the owner verified the store. */
  verified: boolean;
  address: string;
  location: Readonly<{ lat: number; lng: number }>;
  /** From the center of the range. */
  distanceMeters: number;
}>;

export type FindStoresNearbyResult = Readonly<{
  /** Nearest first. */
  stores: readonly NearbyStore[];
  hasMore: boolean;
}>;

const toNearbyStore = (
  store: PublishedStore,
  center: GeoPoint,
  images: ImageStorage,
): NearbyStore => ({
  id: store.id,
  name: store.name,
  category: store.category,
  ...imageUrls(store, images),
  address: store.place.address,
  location: { lat: store.place.location.lat, lng: store.place.location.lng },
  distanceMeters: GeoPoint.distance(center, store.place.location),
});

export async function findStoresNearby({
  container: { repositories, images },
  input: { bounds, center, categories },
}: ServiceArgs<FindStoresNearbyInput>): Promise<FindStoresNearbyResult> {
  const { stores, hasMore } = await repositories.stores.listListedInBounds(
    bounds,
    center,
    categories,
    NEARBY_STORES_LIMIT,
  );
  return {
    stores: stores.map((store) => toNearbyStore(store, center, images)),
    hasMore,
  };
}
