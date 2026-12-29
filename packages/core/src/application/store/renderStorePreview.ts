import type { StoreId } from "@repo/core/domain/shared/id";
import { Store } from "@repo/core/domain/store/entity";
import { StoreLocator } from "@repo/core/domain/store/storeLocator";
import type { ServiceArgs } from "../types";

export type RenderStorePreviewResult =
  | Readonly<{
      kind: "Image";
      /** A PNG of the store as it is now. */
      bytes: Uint8Array;
      /** Whether the store still shows what `revision` stands for. */
      current: boolean;
    }>
  | Readonly<{ kind: "NotFound" }>;

export async function renderStorePreview({
  container: { repositories, images, previewRenderer },
  input: { storeId, revision },
}: ServiceArgs<{
  storeId: StoreId;
  revision: string;
}>): Promise<RenderStorePreviewResult> {
  const located = await StoreLocator.current(repositories.stores, storeId);
  if (located.kind === "notFound" || !Store.isPublic(located.store)) {
    return { kind: "NotFound" };
  }
  const content = Store.preview(located.store);
  const photo = content.photoKey && (await images.read(content.photoKey));
  return {
    kind: "Image",
    bytes: await previewRenderer.render(content, photo),
    // A photo that is missing for now must not be kept as the image for good.
    current:
      revision === content.revision &&
      (content.photoKey === null || photo !== null),
  };
}
