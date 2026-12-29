import type { StoreId } from "@repo/core/domain/shared/id";
import { type PublicStore, Store } from "@repo/core/domain/store/entity";
import type { ImageStorage } from "@repo/core/domain/store/ports/imageStorage";
import { StoreLocator } from "@repo/core/domain/store/storeLocator";
import type { Category, StoreLink } from "@repo/core/domain/store/valueObject";
import type { ServiceArgs } from "../types";
import { imageUrls } from "./imageUrls";

export type PublicStoreView = Readonly<{
  id: StoreId;
  name: string;
  category: Category;
  address: string;
  location: Readonly<{ lat: number; lng: number }>;
  iconUrl: string | null;
  photoUrl: string | null;
  bio: string | null;
  links: readonly Readonly<Pick<StoreLink, "kind" | "url" | "handle">>[];
  closed: boolean;
  /** Whether the owner verified the store. */
  verified: boolean;
  googleMapsUrl: string;
  /** Part of the URL of the preview image. */
  previewRevision: string;
}>;

export type GetPublicStoreResult =
  | Readonly<{ kind: "Public"; store: PublicStoreView }>
  /** The store was merged into another one. */
  | Readonly<{ kind: "Redirect"; storeId: StoreId }>
  | Readonly<{ kind: "NotPublic" }>
  | Readonly<{ kind: "NotFound" }>;

const toView = (store: PublicStore, images: ImageStorage): PublicStoreView => ({
  id: store.id,
  name: store.name,
  category: store.category,
  address: store.place.address,
  location: {
    lat: store.place.location.lat,
    lng: store.place.location.lng,
  },
  ...imageUrls(store, images),
  bio: store.profile?.bio ?? null,
  links: store.links.map(({ kind, url, handle }) => ({ kind, url, handle })),
  closed: store.status.kind === "closed",
  verified: store.ownership !== null,
  googleMapsUrl: Store.googleMapsUrl(store),
  previewRevision: Store.preview(store).revision,
});

export async function getPublicStore({
  container: { repositories, images },
  input: { storeId },
}: ServiceArgs<{ storeId: StoreId }>): Promise<GetPublicStoreResult> {
  const located = await StoreLocator.current(repositories.stores, storeId);
  if (located.kind === "notFound") return { kind: "NotFound" };
  const { store, redirected } = located;
  if (redirected) return { kind: "Redirect", storeId: store.id };
  return Store.isPublic(store)
    ? { kind: "Public", store: toView(store, images) }
    : { kind: "NotPublic" };
}
