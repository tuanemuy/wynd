import {
  addStore,
  draftStore,
  imageKey,
  instagram,
  mergedStore,
  ownership,
  publishedStore,
  storeId,
  WITHDRAWN,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { type PublishedStore, Store } from "@repo/core/domain/store/entity";
import type { ImageKey } from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";
import { BY_ADMIN } from "../../__tests__/actors";
import { container as app } from "../../__tests__/container";
import { createFakePreviewRenderer } from "../../__tests__/previewRenderer";
import { editStoreFacts } from "../editStoreFacts";
import { renderStorePreview } from "../renderStorePreview";

const previewRenderer = createFakePreviewRenderer();
const container = { ...app, previewRenderer };

const render = (n: number, revision: string) =>
  renderStorePreview({ container, input: { storeId: storeId(n), revision } });

const ownedStore = (photoKey: ImageKey) =>
  publishedStore(
    1,
    "Luna",
    { links: [instagram("a")] },
    {
      status: { kind: "listed", review: "settled" },
      ownership: ownership("a", undefined, photoKey),
    },
  );

const imageOf = async (
  store: PublishedStore,
  photo: Uint8Array | null = null,
) => ({
  kind: "Image",
  bytes: await previewRenderer.render(Store.preview(store), photo),
});

describe("renderStorePreview", () => {
  it("TC-store-renderStorePreview-01 draws a store without a photo", async () => {
    const store = await addStore(publishedStore(1));
    const { revision, photoKey } = Store.preview(store);
    expect(photoKey).toBeNull();
    expect(await render(1, revision)).toEqual({
      ...(await imageOf(store)),
      current: true,
    });
  });

  it("TC-store-renderStorePreview-02 draws the photo that the owner chose", async () => {
    const photo = Uint8Array.of(
      ...[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1],
    );
    const put = await container.images.put(photo, "image/png");
    if (!put.ok) throw new Error(put.error.kind);
    const store = await addStore(ownedStore(put.value));
    const { revision, photoKey } = Store.preview(store);
    expect(photoKey).toBe(put.value);
    expect(await render(1, revision)).toEqual({
      ...(await imageOf(store, photo)),
      current: true,
    });
  });

  it("TC-store-renderStorePreview-03 draws no store that is not public", async () => {
    await addStore(draftStore(1));
    await addStore(publishedStore(2, "Luna", {}, WITHDRAWN));
    expect(await render(1, "r")).toEqual({ kind: "NotFound" });
    expect(await render(2, "r")).toEqual({ kind: "NotFound" });
  });

  it("TC-store-renderStorePreview-05 draws the store as it is now under an old revision", async () => {
    const store = await addStore(publishedStore(1, "Luna"));
    const { revision } = Store.preview(store);
    const input = {
      manager: BY_ADMIN,
      storeId: storeId(1),
      version: 1,
      name: "Sol",
      address: store.place.address,
      category: store.category,
    };
    expect(await editStoreFacts({ container, input })).toEqual({
      kind: "Updated",
    });
    expect(await render(1, revision)).toEqual({
      ...(await imageOf(publishedStore(1, "Sol"))),
      current: false,
    });
  });

  it("TC-store-renderStorePreview-06 draws the store that a merged one is now", async () => {
    const target = await addStore(publishedStore(2, "Sol"));
    await addStore(mergedStore(1, 2));
    expect(await render(1, "r")).toEqual({
      ...(await imageOf(target)),
      current: false,
    });
  });

  it("finds no store by an unknown id", async () => {
    expect(await render(9, "r")).toEqual({ kind: "NotFound" });
  });

  it("does not take the image for the current one while the photo is missing", async () => {
    const store = await addStore(ownedStore(imageKey("gone")));
    expect(await render(1, Store.preview(store).revision)).toEqual({
      ...(await imageOf(store)),
      current: false,
    });
  });
});
