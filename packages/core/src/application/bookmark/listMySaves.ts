import type { GeoPoint } from "@repo/core/domain/shared/geo";
import type { StoreId, UserId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import { type SavedStatus, Store } from "@repo/core/domain/store/entity";
import type { Category } from "@repo/core/domain/store/valueObject";
import { imageUrls } from "../store/imageUrls";
import type { ServiceArgs } from "../types";
import { savedStores } from "./savedStores";

export type MySave = Readonly<{
  storeId: StoreId;
  savedAt: Instant;
  visitCount: number;
  memo: string | null;
  store: Readonly<{
    name: string | null;
    category: Category;
    /** The URL of the first link. */
    link: string;
    address: string | null;
    location: GeoPoint | null;
    iconUrl: string | null;
    photoUrl: string | null;
    /** Whether the owner verified the store. */
    verified: boolean;
    status: SavedStatus;
  }>;
}>;

/** Newest first. `categories` of `null` stands for all of them. */
export async function listMySaves({
  container: { repositories, images },
  input: { userId, categories },
}: ServiceArgs<{
  userId: UserId;
  categories: readonly Category[] | null;
}>): Promise<readonly MySave[]> {
  const saved = await savedStores(repositories, userId);
  return saved
    .filter(({ store }) => categories?.includes(store.category) ?? true)
    .map(({ save, store }) => {
      const place = Store.placeOf(store);
      return {
        storeId: store.id,
        savedAt: save.savedAt,
        visitCount: save.visits.length,
        memo: save.memo,
        store: {
          name: store.name,
          category: store.category,
          link: store.links[0].url,
          address: place?.address ?? null,
          location: place?.location ?? null,
          ...imageUrls(store, images),
          status: Store.savedStatus(store),
        },
      };
    });
}
