import {
  AWAITING_REVIEW,
  addStore,
  at,
  CLOSED,
  draftStore,
  imageKey,
  instagram,
  mergedStore,
  place,
  publishedStore,
  storeId,
  storeName,
  unwrap,
  WITHDRAWN,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { StoreProfile } from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";
import { A1 } from "../../__tests__/actors";
import { container } from "../../__tests__/container";
import { getStoreForAdmin } from "../getStoreForAdmin";
import { listReviewQueue } from "../listReviewQueue";
import { searchStoresForAdmin } from "../searchStoresForAdmin";
import { addAt, IN_YANAKA, ofX, S, YANAKA, yanaka } from "./world";

const REJECTED = { kind: "rejected", place: place() } as const;
const minato = instagram("minato_coffee");

describe("listReviewQueue", () => {
  const list = (cursor: string | null = null) =>
    listReviewQueue({ container, input: { admin: A1, cursor } });

  it("TC-store-listReviewQueue-01 lists what an admin has to see, oldest first", async () => {
    const on = (day: number) => ({ createdAt: new Date(2026, 11, day) });
    await addStore(publishedStore(3, "Luna", on(3), AWAITING_REVIEW));
    await addStore(draftStore(2, { kind: "awaitingAddress" }, on(2)));
    await addStore(draftStore(1, undefined, on(1)));
    await addStore(publishedStore(4));
    await addStore(draftStore(5, REJECTED));
    await addStore(publishedStore(6, "Luna", {}, CLOSED));
    await addStore(publishedStore(7, "Luna", {}, WITHDRAWN));
    const { stores, nextCursor } = await list();
    expect(
      stores.map(({ id, state, awaitingReview }) => [
        id,
        state,
        awaitingReview,
      ]),
    ).toEqual([
      [storeId(1), "awaitingConfirmation", false],
      [storeId(2), "awaitingAddress", false],
      [storeId(3), "listed", true],
    ]);
    expect(nextCursor).toBeNull();
  });

  it("reads on after 50 stores", async () => {
    for (let n = 1; n <= 51; n += 1) await addStore(draftStore(n));
    const first = await list();
    expect(first.stores).toHaveLength(50);
    const second = await list(first.nextCursor);
    expect(second.stores.map(({ id }) => id)).toEqual([storeId(51)]);
    expect(second.nextCursor).toBeNull();
  });
});

describe("getStoreForAdmin", () => {
  const get = (id = S) =>
    getStoreForAdmin({ container, input: { admin: A1, storeId: id } });

  it("TC-store-getStoreForAdmin-01 returns all of a store awaiting confirmation", async () => {
    await addAt(
      draftStore(
        1,
        { kind: "awaitingConfirmation", place: yanaka },
        { name: storeName("港珈琲"), links: [minato] },
      ),
      2,
    );
    expect(await get()).toEqual({
      kind: "Found",
      store: {
        id: S,
        version: 2,
        state: "awaitingConfirmation",
        awaitingReview: false,
        verified: false,
        name: "港珈琲",
        category: "other",
        address: YANAKA,
        location: { lat: IN_YANAKA.lat, lng: IN_YANAKA.lng },
        iconUrl: null,
        photoUrl: null,
        removable: true,
        bio: null,
        handle: "minato_coffee",
        url: "https://instagram.com/minato_coffee",
        links: [minato],
      },
    });
  });

  it("TC-store-getStoreForAdmin-02 returns a verified store that has withdrawn", async () => {
    const K1 = imageKey("K1");
    const profile = unwrap(StoreProfile.create({ iconKey: K1, bio: null }));
    await addStore(
      publishedStore(1, "Luna", { profile, links: [instagram("yanaka_bar")] }, {
        ...WITHDRAWN,
        ownership: ofX(),
      } as typeof WITHDRAWN),
    );
    expect(await get()).toMatchObject({
      kind: "Found",
      store: {
        state: "withdrawn",
        verified: true,
        iconUrl: container.images.publicUrl(K1),
      },
    });
  });

  it("TC-store-getStoreForAdmin-03 points a merged store to the current one", async () => {
    await addStore(draftStore(2));
    await addStore(mergedStore(1, 2));
    expect(await get()).toEqual({ kind: "Redirect", storeId: storeId(2) });
  });

  it("finds no unknown store", async () => {
    expect(await get()).toEqual({ kind: "NotFound" });
  });
});

describe("searchStoresForAdmin", () => {
  const search = (query: string) =>
    searchStoresForAdmin({ container, input: { admin: A1, query } });

  it("TC-store-searchStoresForAdmin-01 finds stores in any state by their name", async () => {
    const name = storeName;
    await addStore(draftStore(1, undefined, { name: name("谷中珈琲") }));
    await addStore(draftStore(2, REJECTED, { name: name("港珈琲") }));
    await addStore(publishedStore(3, "珈琲や", {}, WITHDRAWN));
    await addAt(publishedStore(4, "根津珈琲"), 3);
    await addStore(mergedStore(5, 4));
    const found = await search("珈琲");
    expect(found.map(({ id }) => id)).toEqual([4, 2, 3, 1].map(storeId));
    expect(found[0]?.version).toBe(3);
  });

  it("TC-store-searchStoresForAdmin-02 finds a store without a name by its link", async () => {
    await addStore(
      draftStore(
        1,
        { kind: "awaitingAddress" },
        { name: null, links: [minato], createdAt: at("10:00") },
      ),
    );
    expect(await search("MINATO")).toMatchObject([
      { id: S, name: null, handle: "minato_coffee", address: null },
    ]);
  });

  it("TC-store-searchStoresForAdmin-03 finds nothing", async () => {
    await addStore(publishedStore(1));
    expect(await search("zzzz")).toEqual([]);
  });

  it.each([
    "https://www.instagram.com/Minato_Coffee/?hl=ja",
    " HTTPS://instagram.com/minato_coffee",
  ])("finds a store by the URL of its link: %s", async (url) => {
    await addStore(publishedStore(1, "Sol", { links: [minato] }));
    await addStore(publishedStore(2, "Luna"));
    expect((await search(url)).map(({ id }) => id)).toEqual([storeId(1)]);
  });

  it("finds nothing by a URL that no store can have", async () => {
    await addStore(publishedStore(1));
    expect(await search("https://tabelog.com/1")).toEqual([]);
  });

  it("finds 20 stores at most", async () => {
    for (let n = 1; n <= 21; n += 1) await addStore(publishedStore(n));
    expect(await search("Luna")).toHaveLength(20);
  });
});
