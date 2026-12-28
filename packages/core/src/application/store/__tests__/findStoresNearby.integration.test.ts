import {
  addStore,
  bounds,
  CLOSED,
  draftStore,
  imageKey,
  instagram,
  ownership,
  place,
  point,
  publishedStore,
  storeId,
  WITHDRAWN,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import {
  type Category,
  StoreProfile,
} from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";
import { container } from "../../__tests__/container";
import { findStoresNearby } from "../findStoresNearby";

const center = point(35.71, 139.77);
const range = bounds(35.7, 139.76, 35.72, 139.78);

/** A degree of latitude is about 111,195 m. */
const north = (meters: number) => place(35.71 + meters / 111_195, 139.77);

const find = (categories: readonly Category[] | null = null) =>
  findStoresNearby({ container, input: { bounds: range, center, categories } });

const ids = async (categories: readonly Category[] | null = null) =>
  (await find(categories)).stores.map((store) => store.id);

describe("findStoresNearby", () => {
  it("TC-store-findStoresNearby-01 returns the stores of the range, nearest first", async () => {
    await addStore(publishedStore(1, "A", { place: north(300) }));
    await addStore(publishedStore(2, "B", { place: north(100) }));
    await addStore(publishedStore(3, "C", { place: place(35.73, 139.77) }));

    const { stores, hasMore } = await find();
    expect(stores.map(({ name }) => name)).toEqual(["B", "A"]);
    expect(stores.map((store) => Math.round(store.distanceMeters))).toEqual([
      100, 300,
    ]);
    expect(hasMore).toBe(false);
  });

  it("TC-store-findStoresNearby-02 returns only listed stores", async () => {
    await addStore(publishedStore(1, "A", { place: north(100) }));
    await addStore(publishedStore(2, "B", { place: north(100) }, CLOSED));
    await addStore(
      draftStore(3, { kind: "awaitingConfirmation", place: north(100) }),
    );
    await addStore(draftStore(4, { kind: "rejected", place: north(100) }));
    await addStore(publishedStore(5, "E", { place: north(100) }, WITHDRAWN));
    expect(await ids()).toEqual([storeId(1)]);
  });

  it("TC-store-findStoresNearby-03 returns only the given categories", async () => {
    for (const [i, category] of (["cafe", "food", "bar"] as const).entries()) {
      await addStore(
        publishedStore(i + 1, "Luna", { place: north(100 * i), category }),
      );
    }
    expect(await ids(["cafe", "bar"])).toEqual([storeId(1), storeId(3)]);
  });

  it("TC-store-findStoresNearby-04 gives the URL of an icon", async () => {
    const iconKey = imageKey("K");
    const profile = StoreProfile.create({ iconKey, bio: null });
    await addStore(
      publishedStore(1, "A", {
        place: north(100),
        profile: profile.ok && profile.value,
      }),
    );
    await addStore(publishedStore(2, "B", { place: north(200) }));
    expect((await find()).stores.map(({ iconUrl }) => iconUrl)).toEqual([
      container.images.publicUrl(iconKey),
      null,
    ]);
  });

  it("gives the URL of the photo of the owner", async () => {
    const photoKey = imageKey("P");
    await addStore(
      publishedStore(
        1,
        "A",
        { place: north(100), links: [instagram("a")] },
        {
          status: { kind: "listed", review: "settled" },
          ownership: ownership("a", undefined, photoKey),
        },
      ),
    );
    expect((await find()).stores[0]?.photoUrl).toBe(
      container.images.publicUrl(photoKey),
    );
  });

  it("TC-store-findStoresNearby-05 returns nothing where no store is listed", async () => {
    await addStore(publishedStore(1, "A", { place: place(35.73, 139.77) }));
    expect(await find()).toEqual({ stores: [], hasMore: false });
  });

  it("TC-store-findStoresNearby-06 returns the nearest 300 of 301 stores", async () => {
    for (let n = 1; n <= 301; n += 1) {
      await addStore(publishedStore(n, "Luna", { place: north(n) }));
    }
    const { stores, hasMore } = await find();
    expect(stores.map(({ id }) => id)).toEqual(
      Array.from({ length: 300 }, (_, i) => storeId(i + 1)),
    );
    expect(hasMore).toBe(true);
  });
});
