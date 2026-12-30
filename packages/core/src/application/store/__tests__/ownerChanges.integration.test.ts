import {
  addStore,
  draftStore,
  imageKey,
  instagram,
  LISTED,
  mergedStore,
  publishedStore,
  repositories,
  storeId,
  WITHDRAWN,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import {
  type Ownership,
  type Publication,
  type PublishedStore,
  Store,
} from "@repo/core/domain/store/entity";
import type { ImageKey } from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";
import { X, Y } from "../../__tests__/actors";
import { container } from "../../__tests__/container";
import type { OpenedStore } from "../changeStore";
import { closeStore } from "../closeStore";
import { editStoreFacts } from "../editStoreFacts";
import { reopenStore } from "../reopenStore";
import { restoreStore } from "../restoreStore";
import { setStorePhoto } from "../setStorePhoto";
import { unverifyStore } from "../unverifyStore";
import { withdrawStore } from "../withdrawStore";
import { addAt, ofX, S, stored } from "./world";

const S2 = storeId(2);
const K = imageKey("K");
const FORBIDDEN = { kind: "Forbidden" };

type Status = Exclude<Publication["status"], { review: "awaitingReview" }>;
const SETTLED: Status = { kind: "listed", review: "settled" };
const CLOSED: Status = { kind: "closed" };
const withdrawn = (wasClosed: boolean): Status => ({
  kind: "withdrawn",
  wasClosed,
});

const owned = (
  status: Status = SETTLED,
  ownership: Partial<Ownership> = {},
): PublishedStore =>
  publishedStore(
    1,
    "Luna",
    { links: [instagram(X.handle)] },
    { status, ownership: { ...ofX(), ...ownership } },
  );
const BY_X = { kind: "owner", owner: X } as const;
const BY_Y = { identity: Y.identity };
const input = (version: number, id = S) => ({
  owner: X,
  storeId: id,
  version,
});
const expectUnchanged = async (store: Store) =>
  expect(await stored(store.id)).toEqual(store);

describe("setStorePhoto", () => {
  /** A picture of the given size, which starts as a JPEG does. */
  const jpeg = (size: number, fill = 1) => {
    const bytes = new Uint8Array(size).fill(fill);
    bytes.set([0xff, 0xd8, 0xff]);
    return bytes;
  };
  const text = new TextEncoder().encode("写真ではない");
  const set = (
    version: number,
    bytes: Uint8Array | null,
    contentType = "image/jpeg",
    id = S,
  ) =>
    setStorePhoto({
      container,
      input: { ...input(version, id), photo: bytes && { bytes, contentType } },
    });
  const photoKey = async () => {
    const store = await stored();
    return store?.kind === "published" ? store.ownership?.photoKey : undefined;
  };
  const read = async () =>
    container.images.read((await photoKey()) as ImageKey);
  const isUsed = (key: ImageKey) => repositories.stores.isImageReferenced(key);

  it("TC-store-setStorePhoto-01 puts a photo on", async () => {
    await addAt(owned(), 2);
    const bytes = jpeg(2 ** 20);
    expect(await set(2, bytes)).toEqual({ kind: "Updated" });
    expect(await stored()).toMatchObject({
      ownership: { photoKey: expect.any(String) },
      version: 3,
    });
    expect(await read()).toEqual(bytes);
  });

  it("TC-store-setStorePhoto-02 replaces a photo", async () => {
    await addAt(owned(SETTLED, { photoKey: K }), 3);
    const bytes = jpeg(100, 2);
    expect(await set(3, bytes)).toEqual({ kind: "Updated" });
    expect(await photoKey()).not.toBe(K);
    expect(await read()).toEqual(bytes);
    expect(await isUsed(K)).toBe(false);
  });

  it("TC-store-setStorePhoto-03 takes the photo off", async () => {
    await addAt(owned(SETTLED, { photoKey: K }), 3);
    expect(await set(3, null)).toEqual({ kind: "Updated" });
    const store = await stored();
    if (store?.kind !== "published") throw new Error("Expected the store");
    expect(store.ownership).toEqual({ ...ofX(), photoKey: null });
    expect(await isUsed(K)).toBe(false);
    expect(Store.preview(store).photoKey).toBeNull();
  });

  it("TC-store-setStorePhoto-04 keeps the photo when the new one is none", async () => {
    const store = await addAt(owned(SETTLED, { photoKey: K }), 3);
    expect(await set(3, text, "text/plain")).toEqual({ kind: "InvalidImage" });
    expect(await set(3, text, "image/jpeg")).toEqual({ kind: "InvalidImage" });
    await expectUnchanged(store);
  });

  it("TC-store-setStorePhoto-05 is only for the owner", async () => {
    const s1 = await addAt(owned(SETTLED, { ...BY_Y, photoKey: K }), 3);
    const s2 = await addStore(publishedStore(2));
    expect(await set(3, jpeg(100))).toEqual(FORBIDDEN);
    expect(await set(1, jpeg(100), "image/jpeg", S2)).toEqual(FORBIDDEN);
    await expectUnchanged(s1);
    await expectUnchanged(s2);
  });

  it("TC-store-setStorePhoto-06 keeps the photo of a store that changed", async () => {
    const store = await addAt(owned(SETTLED, { photoKey: K }), 4);
    const before = await container.images.listKeys(
      new Date(Date.now() + 60_000),
      null,
      500,
    );
    const bytes = jpeg(100, 6);
    expect(await set(3, bytes)).toEqual({ kind: "VersionConflict" });
    await expectUnchanged(store);
    const after = await container.images.listKeys(
      new Date(Date.now() + 60_000),
      null,
      500,
    );
    const [left, ...others] = after.keys.filter(
      (key) => !before.keys.includes(key),
    );
    if (!left) throw new Error("Expected the new image");
    expect(others).toEqual([]);
    expect(await container.images.read(left)).toEqual(bytes);
    expect(await isUsed(left)).toBe(false);
  });
});

describe("withdrawStore", () => {
  const withdraw = (version: number) =>
    withdrawStore({ container, input: input(version) });

  it("TC-store-withdrawStore-01 takes a listed store off", async () => {
    const store = await addAt(owned(), 3);
    expect(await withdraw(3)).toEqual({ kind: "Withdrawn" });
    expect(await stored()).toEqual({
      ...store,
      status: withdrawn(false),
      version: 4,
    });
  });

  it("TC-store-withdrawStore-02 does it once", async () => {
    const store = await addAt(owned(withdrawn(false)), 4);
    expect(await withdraw(4)).toEqual({ kind: "NotWithdrawable" });
    await expectUnchanged(store);
  });

  it("TC-store-withdrawStore-03 is only for the owner", async () => {
    const store = await addAt(owned(SETTLED, BY_Y), 3);
    expect(await withdraw(3)).toEqual(FORBIDDEN);
    await expectUnchanged(store);
  });

  it("TC-store-withdrawStore-06 remembers that the store was closed", async () => {
    await addAt(owned(CLOSED), 5);
    expect(await withdraw(5)).toEqual({ kind: "Withdrawn" });
    expect(await stored()).toMatchObject({ status: withdrawn(true) });
  });
});

describe("restoreStore", () => {
  const restore = (version: number, id = S) =>
    restoreStore({ container, input: input(version, id) });

  it("TC-store-restoreStore-01 lists the store again", async () => {
    const store = await addAt(owned(withdrawn(false)), 5);
    expect(await restore(5)).toEqual({ kind: "Restored" });
    expect(await stored()).toEqual({ ...store, status: SETTLED, version: 6 });
  });

  it("TC-store-restoreStore-02 needs a withdrawn store", async () => {
    const store = await addAt(owned(), 3);
    expect(await restore(3)).toEqual({ kind: "NotWithdrawn" });
    await expectUnchanged(store);
  });

  it("TC-store-restoreStore-03 is only for the owner of today", async () => {
    const s1 = await addAt(owned(withdrawn(false), BY_Y), 6);
    await addAt(
      publishedStore(
        2,
        "Sol",
        { links: [instagram("sol")] },
        { status: withdrawn(false), ownership: ofX("sol") },
      ),
      3,
    );
    expect(await unverifyStore({ container, input: input(3, S2) })).toEqual({
      kind: "Released",
    });
    const s2 = await stored(S2);
    expect(await restore(6)).toEqual(FORBIDDEN);
    expect(await restore(4, S2)).toEqual(FORBIDDEN);
    await expectUnchanged(s1);
    expect(s2).toMatchObject({ status: withdrawn(false), version: 4 });
    expect(await stored(S2)).toEqual(s2);
  });

  it("TC-store-restoreStore-06 brings a closed store back as closed", async () => {
    await addAt(owned(withdrawn(true)), 7);
    expect(await restore(7)).toEqual({ kind: "Restored" });
    expect(await stored()).toMatchObject({ status: CLOSED });
  });
});

describe("unverifyStore", () => {
  const release = (version: number, id = S) =>
    unverifyStore({ container, input: input(version, id) });

  it("TC-store-unverifyStore-01 gives the verification and the photo up", async () => {
    const store = await addAt(owned(CLOSED, { photoKey: K }), 4);
    expect(await release(4)).toEqual({ kind: "Released" });
    expect(await stored()).toEqual({ ...store, ownership: null, version: 5 });
    expect(await repositories.stores.findByOwner(X.identity)).toBeNull();
    expect(await repositories.stores.isImageReferenced(K)).toBe(false);
  });

  it("TC-store-unverifyStore-03 is only for the owner", async () => {
    const s1 = await addAt(owned(SETTLED, BY_Y), 2);
    const s2 = await addStore(publishedStore(2, "Sol", {}, LISTED));
    expect(await release(2)).toEqual(FORBIDDEN);
    expect(await release(1, S2)).toEqual(FORBIDDEN);
    await expectUnchanged(s1);
    await expectUnchanged(s2);
  });

  it("TC-store-unverifyStore-06 leaves a withdrawn store withdrawn", async () => {
    const store = await addAt(owned(withdrawn(false)), 2);
    expect(await release(2)).toEqual({ kind: "Released" });
    expect(await stored()).toEqual({ ...store, ...WITHDRAWN, version: 3 });
  });
});

describe.each([
  [
    "setStorePhoto",
    (opened: OpenedStore) =>
      setStorePhoto({ container, input: { ...opened, owner: X, photo: null } }),
  ],
  [
    "withdrawStore",
    (opened: OpenedStore) =>
      withdrawStore({ container, input: { ...opened, owner: X } }),
  ],
  [
    "restoreStore",
    (opened: OpenedStore) =>
      restoreStore({ container, input: { ...opened, owner: X } }),
  ],
  [
    "unverifyStore",
    (opened: OpenedStore) =>
      unverifyStore({ container, input: { ...opened, owner: X } }),
  ],
  [
    "closeStore",
    (opened: OpenedStore) =>
      closeStore({ container, input: { ...opened, manager: BY_X } }),
  ],
  [
    "reopenStore",
    (opened: OpenedStore) =>
      reopenStore({ container, input: { ...opened, manager: BY_X } }),
  ],
  [
    "editStoreFacts",
    (opened: OpenedStore) =>
      editStoreFacts({
        container,
        input: {
          ...opened,
          manager: BY_X,
          name: "別の店",
          address: "どこにもない場所",
          category: "cafe",
        },
      }),
  ],
] as const)("%s of a store that is not as the owner saw it", (_, change) => {
  it("tells that it changed", async () => {
    const store = await addAt(owned(), 3);
    for (const version of [2, 4]) {
      expect(await change({ storeId: S, version })).toEqual({
        kind: "VersionConflict",
      });
    }
    await expectUnchanged(store);
  });

  it("tells that the owner lost it, whatever else changed", async () => {
    const store = await addAt(owned(SETTLED, BY_Y), 3);
    const s2 = await addStore(publishedStore(2));
    for (const version of [2, 3]) {
      expect(await change({ storeId: S, version })).toEqual(FORBIDDEN);
    }
    expect(await change({ storeId: S2, version: 5 })).toEqual(FORBIDDEN);
    await expectUnchanged(store);
    await expectUnchanged(s2);
  });

  it("finds no store that is gone or merged, and changes no draft", async () => {
    expect(await change({ storeId: S, version: 1 })).toEqual({
      kind: "NotFound",
    });
    await addStore(publishedStore(2));
    await addStore(mergedStore(1, 2));
    expect(await change({ storeId: S, version: 1 })).toEqual({
      kind: "NotFound",
    });
    await addStore(draftStore(3));
    expect(await change({ storeId: storeId(3), version: 1 })).toEqual(
      FORBIDDEN,
    );
  });
});
