import {
  addStore,
  CLOSED,
  draftStore,
  imageKey,
  instagram,
  mergedStore,
  ownership,
  place,
  publishedStore,
  storeId,
  unwrap,
  WITHDRAWN,
  website,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { Store } from "@repo/core/domain/store/entity";
import { Address, StoreProfile } from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";
import { BY_ADMIN } from "../../__tests__/actors";
import { container } from "../../__tests__/container";
import { closeStore } from "../closeStore";
import { editStoreFacts } from "../editStoreFacts";
import { getPublicStore } from "../getPublicStore";

const get = (n: number) =>
  getPublicStore({ container, input: { storeId: storeId(n) } });

const getStore = async (n: number) => {
  const result = await get(n);
  if (result.kind !== "Public") throw new Error(result.kind);
  return result.store;
};

const K = imageKey("K");
const minato = publishedStore(1, "港珈琲", {
  place: {
    ...place(),
    address: unwrap(Address.parse("東京都台東区谷中1-2-3")),
  },
  category: "cafe",
  profile: unwrap(StoreProfile.create({ iconKey: K, bio: "谷中の珈琲店" })),
  links: [instagram("minato_coffee"), website("minato.example")],
});

describe("getPublicStore", () => {
  it("TC-store-getPublicStore-01 returns what the page of a listed store shows", async () => {
    await addStore(minato);
    expect(await get(1)).toEqual({
      kind: "Public",
      store: {
        id: minato.id,
        name: "港珈琲",
        category: "cafe",
        address: "東京都台東区谷中1-2-3",
        location: { ...minato.place.location },
        iconUrl: container.images.publicUrl(K),
        photoUrl: null,
        bio: "谷中の珈琲店",
        links: [
          {
            kind: "instagram",
            url: "https://instagram.com/minato_coffee",
            handle: "minato_coffee",
          },
          { kind: "website", url: "https://minato.example", handle: null },
        ],
        closed: false,
        verified: false,
        googleMapsUrl: Store.googleMapsUrl(minato),
        previewRevision: Store.preview(minato).revision,
      },
    });
  });

  it("TC-store-getPublicStore-02 tells that a store is closed", async () => {
    await addStore(publishedStore(1, "Luna", {}, CLOSED));
    expect(await getStore(1)).toMatchObject({ closed: true });
  });

  it("TC-store-getPublicStore-03 tells that the owner verified a store", async () => {
    const store = await addStore(
      publishedStore(
        1,
        "Luna",
        { links: [instagram("a")] },
        {
          status: { kind: "listed", review: "settled" },
          ownership: ownership("a", undefined, imageKey("P")),
        },
      ),
    );
    expect(await getStore(1)).toMatchObject({
      verified: true,
      closed: false,
      photoUrl: container.images.publicUrl(imageKey("P")),
      previewRevision: Store.preview(store).revision,
    });
  });

  it("TC-store-getPublicStore-04 keeps the information of other stores back", async () => {
    await addStore(draftStore(1));
    await addStore(publishedStore(2, "Luna", {}, WITHDRAWN));
    expect(await get(1)).toEqual({ kind: "NotPublic" });
    expect(await get(2)).toEqual({ kind: "NotPublic" });
  });

  it("TC-store-getPublicStore-05 points a merged store to the current one", async () => {
    await addStore(publishedStore(2));
    await addStore(mergedStore(1, 2));
    expect(await get(1)).toEqual({ kind: "Redirect", storeId: storeId(2) });
  });

  it("TC-store-getPublicStore-08 changes the revision with the name, not with the closing", async () => {
    await addStore(minato);
    const r1 = (await getStore(1)).previewRevision;

    const opened = { manager: BY_ADMIN, storeId: storeId(1) };
    expect(
      await closeStore({ container, input: { ...opened, version: 1 } }),
    ).toEqual({ kind: "Closed" });
    expect(await getStore(1)).toMatchObject({
      closed: true,
      previewRevision: r1,
    });

    const input = {
      ...opened,
      version: 2,
      name: "港珈琲 本店",
      address: minato.place.address,
      category: minato.category,
    };
    expect(await editStoreFacts({ container, input })).toEqual({
      kind: "Updated",
    });
    expect((await getStore(1)).previewRevision).not.toBe(r1);
  });

  it("TC-store-getPublicStore-09 finds no store by an unknown id", async () => {
    expect(await get(9)).toEqual({ kind: "NotFound" });
  });
});
