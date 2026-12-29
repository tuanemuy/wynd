import type { StoreId } from "@repo/core/domain/shared/id";
import {
  type DraftStatus,
  type LiveStore,
  type PublishedStore,
  Store,
} from "@repo/core/domain/store/entity";
import type { ImageStorage } from "@repo/core/domain/store/ports/imageStorage";
import type { Category, StoreLink } from "@repo/core/domain/store/valueObject";
import { imageUrls } from "./imageUrls";

export type StoreState = DraftStatus["kind"] | PublishedStore["status"]["kind"];

/** What an admin sees of a store in a list, whatever its state. */
export type StoreSummary = Readonly<{
  id: StoreId;
  version: number;
  state: StoreState;
  awaitingReview: boolean;
  verified: boolean;
  name: string | null;
  category: Category;
  address: string | null;
  iconUrl: string | null;
  photoUrl: string | null;
  /** That of the first link. The website has no handle. */
  handle: string | null;
  url: string;
}>;

/** All an admin sees of a store. */
export type AdminStoreView = StoreSummary &
  Readonly<{
    location: Readonly<{ lat: number; lng: number }> | null;
    bio: string | null;
    links: readonly StoreLink[];
    /** Whether an admin may reject it, or merge it into another store. */
    removable: boolean;
  }>;

export function toSummary(
  store: LiveStore,
  images: ImageStorage,
): StoreSummary {
  const [{ handle, url }] = store.links;
  return {
    id: store.id,
    version: store.version,
    state: store.status.kind,
    awaitingReview: store.kind === "published" && Store.isInReviewQueue(store),
    verified: store.kind === "published" && store.ownership !== null,
    name: store.name,
    category: store.category,
    address: Store.placeOf(store)?.address ?? null,
    ...imageUrls(store, images),
    handle,
    url,
  };
}

export function toAdminView(
  store: LiveStore,
  images: ImageStorage,
): AdminStoreView {
  const location = Store.placeOf(store)?.location ?? null;
  return {
    ...toSummary(store, images),
    location: location && { lat: location.lat, lng: location.lng },
    bio: store.profile?.bio ?? null,
    links: store.links,
    removable: Store.isAdminRemovable(store),
  };
}
