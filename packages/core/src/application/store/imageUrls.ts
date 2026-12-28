import type { PublishedStore } from "@repo/core/domain/store/entity";
import type { ImageStorage } from "@repo/core/domain/store/ports/imageStorage";
import type { ImageKey } from "@repo/core/domain/store/valueObject";

export function imageUrls(
  { profile, ownership }: PublishedStore,
  images: ImageStorage,
): Readonly<{ iconUrl: string | null; photoUrl: string | null }> {
  const urlOf = (key: ImageKey | null | undefined) =>
    key ? images.publicUrl(key) : null;
  return {
    iconUrl: urlOf(profile?.iconKey),
    photoUrl: urlOf(ownership?.photoKey),
  };
}
