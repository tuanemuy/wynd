import {
  addStore,
  CLOSED,
  draftStore,
  place,
  point,
  publishedStore,
  storeId,
  storeName,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import type { GeoPoint } from "@repo/core/domain/shared/geo";
import type { LocationCandidate } from "@repo/core/domain/store/ports/placeDirectory";
import { ok } from "@repo/core/lib/result";
import { describe, expect, it, vi } from "vitest";
import { container } from "../../__tests__/container";
import { createFakePlaceDirectory } from "../../__tests__/placeDirectory";
import { searchDestinations } from "../searchDestinations";

const YANAKA: LocationCandidate = {
  label: "谷中",
  kind: "area",
  area: "東京都台東区",
  location: point(35.7265, 139.7665),
  radiusMeters: 1000,
};
const SENDAGI: LocationCandidate = {
  label: "千駄木駅",
  kind: "station",
  area: "東京都文京区",
  location: point(35.7257, 139.7633),
  radiusMeters: 1000,
};

const search = (
  query: string,
  places = createFakePlaceDirectory([]),
  near: GeoPoint | null = null,
) =>
  searchDestinations({
    container: { ...container, places },
    input: { query, near },
  });

const storeIds = async (query: string) =>
  (await search(query)).stores.map(({ id }) => id);

describe("searchDestinations", () => {
  it("TC-store-searchDestinations-01 finds locations and stores", async () => {
    await addStore(
      publishedStore(1, "谷中珈琲", {
        place: place(35.7, 139.7),
        category: "cafe",
      }),
    );
    const searchLocations = vi.fn(async () => ok([YANAKA, SENDAGI]));
    const places = { ...createFakePlaceDirectory([]), searchLocations };
    expect(await search("谷中", places)).toEqual({
      locations: { kind: "Found", candidates: [YANAKA, SENDAGI] },
      stores: [
        {
          id: storeId(1),
          name: "谷中珈琲",
          category: "cafe",
          address: "東京都渋谷区1-2-3",
          location: { lat: 35.7, lng: 139.7 },
        },
      ],
    });
    expect(searchLocations).toHaveBeenCalledExactlyOnceWith("谷中", null, 5);
  });

  it("TC-store-searchDestinations-02 finds only listed stores", async () => {
    await addStore(publishedStore(1, "谷中 A", {}, CLOSED));
    await addStore(draftStore(2, undefined, { name: storeName("谷中 B") }));
    await addStore(publishedStore(3, "谷中 C"));
    expect(await storeIds("谷中")).toEqual([storeId(3)]);
  });

  it("TC-store-searchDestinations-03 finds nothing", async () => {
    await addStore(publishedStore(1, "谷中珈琲"));
    expect(await search("zzzz", createFakePlaceDirectory([YANAKA]))).toEqual({
      locations: { kind: "Found", candidates: [] },
      stores: [],
    });
  });

  it("TC-store-searchDestinations-04 finds stores without the directory", async () => {
    await addStore(publishedStore(1, "谷中珈琲"));
    const { locations, stores } = await search(
      "谷中",
      createFakePlaceDirectory("unavailable"),
    );
    expect(locations).toEqual({ kind: "LocationsUnavailable" });
    expect(stores.map(({ id }) => id)).toEqual([storeId(1)]);
  });

  it("TC-store-searchDestinations-05 puts what is near first", async () => {
    const far = {
      ...YANAKA,
      area: "大阪府大阪市",
      location: point(34.7, 135.5),
    };
    await addStore(publishedStore(1, "谷中 A", { place: place(34.7, 135.5) }));
    await addStore(
      publishedStore(2, "谷中 B", { place: place(35.72, 139.76) }),
    );
    const { locations, stores } = await search(
      "谷中",
      createFakePlaceDirectory([far, YANAKA]),
      point(35.72, 139.76),
    );
    expect(locations).toEqual({ kind: "Found", candidates: [YANAKA, far] });
    expect(stores.map(({ id }) => id)).toEqual([2, 1].map(storeId));
  });

  it("finds up to five stores", async () => {
    for (let n = 1; n <= 6; n++) await addStore(publishedStore(n, "谷中"));
    expect(await storeIds("谷中")).toEqual([1, 2, 3, 4, 5].map(storeId));
  });

  it("does not search for spaces", async () => {
    await addStore(publishedStore(1, "谷中 珈琲"));
    const places = createFakePlaceDirectory("unavailable");
    expect(await search(" 　", places)).toEqual({
      locations: { kind: "Found", candidates: [] },
      stores: [],
    });
    expect(await storeIds(" 谷中 ")).toEqual([storeId(1)]);
  });
});
