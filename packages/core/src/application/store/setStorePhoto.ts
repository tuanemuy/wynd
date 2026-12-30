import type { OwnerActor } from "@repo/core/domain/shared/actor";
import { type Forbidden, Store } from "@repo/core/domain/store/entity";
import type { InvalidImage } from "@repo/core/domain/store/ports/imageStorage";
import { ok } from "@repo/core/lib/result";
import type { ServiceArgs } from "../types";
import {
  changeStoreOf,
  type OpenedStore,
  type StaleStore,
} from "./changeStore";

export type SetStorePhotoResult =
  | Readonly<{ kind: "Updated" }>
  | InvalidImage
  | Forbidden
  | StaleStore;

/**
 * Changes the photo of the preview image. An image that a failed change leaves
 * behind belongs to no store.
 */
export async function setStorePhoto({
  container: { repositories, images },
  input: { owner, photo, ...opened },
}: ServiceArgs<
  OpenedStore &
    Readonly<{
      owner: OwnerActor;
      photo: Readonly<{ bytes: Uint8Array; contentType: string }> | null;
    }>
>): Promise<SetStorePhotoResult> {
  const put = photo
    ? await images.put(photo.bytes, photo.contentType)
    : ok(null);
  if (!put.ok) return put.error;
  const changed = await changeStoreOf(
    { kind: "owner", owner },
    repositories.stores,
    opened,
    (store) => Store.setPhoto(store, owner, put.value),
  );
  return changed.ok ? { kind: "Updated" } : changed.error;
}
