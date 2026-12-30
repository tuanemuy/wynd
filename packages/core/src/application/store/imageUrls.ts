import type { LiveStore } from "@repo/core/domain/store/entity";
import type { ImageStorage } from "@repo/core/domain/store/ports/imageStorage";
import type { ImageKey } from "@repo/core/domain/store/valueObject";

/**
 * What a view shows a store with. The icon is there for every store, but only
 * that of a `verified` one is the choice of its owner.
 */
export function imageUrls(
  store: LiveStore,
  images: ImageStorage,
): Readonly<{
  iconUrl: string | null;
  photoUrl: string | null;
  verified: boolean;
}> {
  const urlOf = (key: ImageKey | null | undefined) =>
    key ? images.publicUrl(key) : null;
  const ownership = store.kind === "published" ? store.ownership : null;
  return {
    iconUrl: urlOf(store.profile?.iconKey),
    photoUrl: urlOf(ownership?.photoKey),
    verified: ownership !== null,
  };
}
