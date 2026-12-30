import {
  AWAITING_REVIEW,
  addStore,
  draftStore,
  imageKey,
  instagram,
  placeRef,
  publishedStore,
  repositories,
  storeId,
  storeName,
  unwrap,
  website,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { createSampleLinkProfileSource } from "@repo/core/adapters/sample/linkProfileSource";
import type { UnitOfWork } from "@repo/core/domain/shared/ports/unitOfWork";
import type { LinkProfile } from "@repo/core/domain/store/ports/linkProfileSource";
import type { PlaceMatch } from "@repo/core/domain/store/ports/placeDirectory";
import type { StoreTx } from "@repo/core/domain/store/transaction";
import { StoreProfile } from "@repo/core/domain/store/valueObject";
import { err } from "@repo/core/lib/result";
import { describe, expect, it, vi } from "vitest";
import { A1 } from "../../__tests__/actors";
import { container } from "../../__tests__/container";
import { createFakePlaceDirectory } from "../../__tests__/placeDirectory";
import type { Container } from "../../di/types";
import { addStoreByUrl } from "../addStoreByUrl";
import { stored, yanaka } from "./world";

const N = storeId(9);
const URL = "https://instagram.com/minato_coffee";
const minato = instagram("minato_coffee");
const site = website("minato.example");
const R = placeRef("R");
const K = imageKey("K");

const MATCH: PlaceMatch = {
  placeRef: R,
  name: storeName("港珈琲"),
  place: yanaka,
  categoryHint: null,
  links: [],
};
const PROFILE = {
  displayName: "Minato Coffee",
  bio: null,
  iconUrl: null,
  professional: true,
};
const WITH_ICON = { ...PROFILE, iconUrl: "https://cdn.example/icon.png" };

/** The directory finds the place whatever the hint says. */
const finding = (match: PlaceMatch): Container["places"] => ({
  ...createFakePlaceDirectory([]),
  lookup: async () => ({ ok: true, value: match }),
});

const world = (
  account: LinkProfile | null,
  places: Container["places"] = createFakePlaceDirectory([]),
): Container => ({
  ...container,
  idGenerator: { newId: () => N },
  profiles: createSampleLinkProfileSource(
    account ? { minato_coffee: account } : {},
  ),
  places,
  images: {
    ...container.images,
    putFromUrl: async () => ({ ok: true, value: K }),
  },
});

const run = (used: Container, url = URL) =>
  addStoreByUrl({ container: used, input: { admin: A1, url } });
const CREATED = { kind: "Created", storeId: N };

const UNAVAILABLE = { kind: "ImageUnavailable" } as const;

describe("addStoreByUrl", () => {
  it("TC-store-addStoreByUrl-01 lists the store of a professional account", async () => {
    const used = world(PROFILE, finding(MATCH));
    expect(await run(used, "https://www.instagram.com/minato_coffee/")).toEqual(
      CREATED,
    );
    expect(await stored(N)).toMatchObject({
      kind: "published",
      ...AWAITING_REVIEW,
      name: "港珈琲",
      links: [minato],
      placeRef: R,
      favored: true,
      version: 1,
    });
    expect(await repositories.saves.countByStore(N)).toMatchObject({
      saved: 0,
    });
  });

  it("TC-store-addStoreByUrl-02 adds a store without an address", async () => {
    const used = world(PROFILE, createFakePlaceDirectory("unavailable"));
    expect(await run(used)).toEqual(CREATED);
    expect(await stored(N)).toMatchObject({
      status: { kind: "awaitingAddress" },
      name: "Minato Coffee",
    });
  });

  it("TC-store-addStoreByUrl-04 opens the store that has the link", async () => {
    const store = await addStore(
      publishedStore(1, "Luna", { links: [minato] }),
    );
    expect(
      await run(
        world(PROFILE),
        "https://www.instagram.com/Minato_Coffee/?igsh=abc",
      ),
    ).toEqual({ kind: "Existing", storeId: store.id });
    expect(await stored(N)).toBeNull();
    expect(await stored()).toEqual(store);
  });

  it("TC-store-addStoreByUrl-05 refuses what is not a URL", async () => {
    expect(await run(world(PROFILE), "港珈琲")).toEqual({ kind: "InvalidUrl" });
    expect(await stored(N)).toBeNull();
  });

  /** Lets `work` commit after the lookups and before the scope. */
  const beforeScope = (used: Container, work: () => Promise<unknown>) => {
    const store: UnitOfWork<StoreTx> = {
      run: async (scope) => {
        await work();
        return used.unitsOfWork.store.run(scope);
      },
    };
    return { ...used, unitsOfWork: { ...used.unitsOfWork, store } };
  };

  it("TC-store-addStoreByUrl-06 opens a store that was added meanwhile", async () => {
    const PNG = Uint8Array.from("\x89PNG\r\n\x1a\n", (c) => c.charCodeAt(0));
    const icon = unwrap(await container.images.put(PNG, "image/png"));
    const K1 = imageKey("K1");
    const B = publishedStore(1, "Luna", {
      links: [minato],
      profile: unwrap(StoreProfile.create({ iconKey: K1, bio: null })),
    });
    const base = world(WITH_ICON, finding(MATCH));
    const images = {
      ...base.images,
      putFromUrl: async () => ({ ok: true, value: icon }) as const,
    };
    const used = beforeScope({ ...base, images }, () => addStore(B));
    expect(await run(used)).toEqual({ kind: "Existing", storeId: B.id });
    const { stores } = repositories;
    expect(await stores.findByLinkKey(minato.key)).toMatchObject({
      id: B.id,
      profile: { iconKey: K1 },
    });
    expect(await stored(N)).toBeNull();
    expect(await container.images.read(icon)).toEqual(PNG);
    expect(await stores.isImageReferenced(icon)).toBe(false);
  });

  it("TC-store-addStoreByUrl-07 completes the store at the place", async () => {
    await addStore(
      draftStore(
        1,
        { kind: "awaitingConfirmation", place: yanaka },
        { name: storeName("港珈琲"), links: [site], placeRef: R },
      ),
    );
    expect(await run(world(WITH_ICON, finding(MATCH)))).toEqual({
      kind: "Existing",
      storeId: storeId(1),
    });
    expect(await stored(N)).toBeNull();
    expect(await stored()).toMatchObject({
      kind: "published",
      ...AWAITING_REVIEW,
      links: [site, minato],
      profile: { iconKey: K },
      favored: true,
    });
  });

  it("TC-store-addStoreByUrl-08 adds a store that nothing is known about", async () => {
    const used: Container = {
      ...world(null),
      profiles: { fetch: async () => err({ kind: "SourceUnavailable" }) },
    };
    expect(await run(used)).toEqual(CREATED);
    expect(await stored(N)).toMatchObject({
      status: { kind: "awaitingAddress" },
      name: null,
      profile: null,
      favored: false,
    });
  });

  it("TC-store-addStoreByUrl-09 goes on without an icon", async () => {
    const base = world({ ...WITH_ICON, bio: "谷中の珈琲店" }, finding(MATCH));
    const putFromUrl = vi.fn(async () => err(UNAVAILABLE));
    const used = { ...base, images: { ...base.images, putFromUrl } };
    expect(await run(used)).toEqual(CREATED);
    expect(putFromUrl).toHaveBeenCalledWith(WITH_ICON.iconUrl);
    expect(await stored(N)).toMatchObject({
      profile: { iconKey: null, bio: "谷中の珈琲店" },
    });
  });

  it("TC-store-addStoreByUrl-10 takes a post for a site", async () => {
    expect(await run(world(PROFILE), "https://instagram.com/p/abc123")).toEqual(
      CREATED,
    );
    expect(await stored(N)).toMatchObject({
      links: [{ kind: "website", key: "website:instagram.com/p/abc123" }],
    });
  });

  it("conflicts when the store loses the link meanwhile", async () => {
    const store = publishedStore(1, "Luna", { links: [minato, site] });
    await addStore(store);
    const used = beforeScope(world(PROFILE), () =>
      repositories.stores.save({ ...store, links: [site] }, 1),
    );
    expect(await run(used)).toEqual({ kind: "Conflict" });
    expect(await stored(N)).toBeNull();
  });
});
