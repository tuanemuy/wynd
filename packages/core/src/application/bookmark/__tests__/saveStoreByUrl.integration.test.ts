import {
  AWAITING_REVIEW,
  draftStore,
  imageKey,
  instagram,
  place,
  placeRef,
  point,
  publishedStore,
  repositories,
  save,
  storeId,
  storeName,
  unwrap,
  userId,
  WITHDRAWN,
  website,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import {
  createSampleLinkProfileSource,
  type SampleAccounts,
} from "@repo/core/adapters/sample/linkProfileSource";
import type { StoreId } from "@repo/core/domain/shared/id";
import type { UnitOfWork } from "@repo/core/domain/shared/ports/unitOfWork";
import type {
  PlaceHint,
  PlaceMatch,
} from "@repo/core/domain/store/ports/placeDirectory";
import { StoreProfile } from "@repo/core/domain/store/valueObject";
import { ok } from "@repo/core/lib/result";
import { describe, expect, it } from "vitest";
import { A1 } from "../../__tests__/actors";
import { createFakePlaceDirectory } from "../../__tests__/placeDirectory";
import type { Container } from "../../di/types";
import { removeStoreLink } from "../../store/removeStoreLink";
import { saveStoreByUrl } from "../saveStoreByUrl";
import {
  change,
  container,
  counts,
  find,
  S1,
  seed,
  seedGoneGuest,
  U1,
} from "./records";

const now = "2026-05-01T10:00Z";
const U2 = userId(2);
const HINATA = "https://instagram.com/hinata_cafe";
const hinata = instagram("hinata_cafe");
const K1 = imageKey("K1");

const match = (
  ref: string,
  name: string,
  overrides: Partial<PlaceMatch> = {},
): PlaceMatch => ({
  placeRef: placeRef(ref),
  name: storeName(name),
  place: place(),
  categoryHint: null,
  links: [],
  ...overrides,
});

type World = Readonly<{
  accounts?: SampleAccounts;
  places?: readonly PlaceMatch[];
  /** The ids of new stores, in turn. */
  newId?: StoreId;
}>;

const world = ({
  accounts = {},
  places = [],
  newId = storeId(9),
}: World = {}): Container => {
  const base = container(now, newId);
  return {
    ...base,
    profiles: createSampleLinkProfileSource(accounts),
    places: createFakePlaceDirectory([], places),
    images: { ...base.images, putFromUrl: async () => ok(K1) },
  };
};

const run = (
  url: string,
  {
    in: used = world(),
    user = U1,
    name = null,
    address = null,
    near = null,
  }: Partial<{
    in: Container;
    user: typeof U1;
    name: string | null;
    address: string | null;
    near: PlaceHint["near"];
  }> = {},
) =>
  saveStoreByUrl({
    container: used,
    input: { userId: user, url, name, address, near },
  });

/** Lets `work` commit after the lookups and before the scope of the save. */
const beforeScope = (
  used: Container,
  work: () => Promise<unknown>,
): Container => {
  let done = false;
  const bookmark: UnitOfWork<never> = {
    run: async (scope) => {
      if (!done) {
        done = true;
        await work();
      }
      return used.unitsOfWork.bookmark.run(scope as never);
    },
  };
  return {
    ...used,
    unitsOfWork: { ...used.unitsOfWork, bookmark: bookmark as never },
  };
};

const stored = (id = S1) => repositories.stores.findById(id);
const holderOf = (key: string) =>
  repositories.stores.findByLinkKey(key as typeof hinata.key);

const waiting = (overrides = {}) =>
  draftStore(
    1,
    { kind: "awaitingConfirmation", place: place() },
    { name: storeName("喫茶ひなた"), links: [hinata], ...overrides },
  );
const listed = (overrides = {}) =>
  publishedStore(1, "喫茶ひなた", { links: [hinata], ...overrides });

const PROFILE = {
  displayName: "Hinata Cafe",
  bio: "谷中の喫茶店",
  iconUrl: "https://cdn.example/i.jpg",
};

describe("saveStoreByUrl", () => {
  it("TC-bookmark-saveStoreByUrl-01 makes a store of a professional account and lists it", async () => {
    await seed([]);
    const P1 = place(35.72, 139.76);
    const used = world({
      accounts: { hinata_cafe: PROFILE },
      newId: S1,
    });
    const places = {
      ...used.places,
      lookup: async () =>
        ok(match("PR1", "喫茶ひなた", { place: P1, categoryHint: "cafe" })),
    };
    expect(
      await run("https://www.instagram.com/hinata_cafe/", {
        in: { ...used, places },
      }),
    ).toEqual({ kind: "Saved", storeId: S1, created: true, isPublic: true });
    expect(await stored()).toEqual(
      publishedStore(
        1,
        "喫茶ひなた",
        {
          links: [hinata],
          place: P1,
          category: "cafe",
          placeRef: placeRef("PR1"),
          profile: unwrap(
            StoreProfile.create({ iconKey: K1, bio: "谷中の喫茶店" }),
          ),
          favored: true,
          createdAt: new Date(now),
        },
        AWAITING_REVIEW,
      ),
    );
    expect(await find()).toEqual({
      userId: U1,
      storeId: S1,
      savedAt: new Date(now),
      visits: [],
      memo: null,
    });
    expect(await counts()).toEqual({ saved: 1, visited: 0 });
  });

  it("TC-bookmark-saveStoreByUrl-02 makes a store of a site wait", async () => {
    await seed([]);
    const P2 = match("PR2", "パン屋こむぎ");
    const [name, address] = ["パン屋こむぎ", P2.place.address];
    const used = world({ places: [P2], newId: storeId(2) });
    expect(
      await run("https://komugi.example/", { in: used, name, address }),
    ).toEqual({
      kind: "Saved",
      storeId: storeId(2),
      created: true,
      isPublic: false,
    });
    expect(await stored(storeId(2))).toMatchObject({
      kind: "draft",
      name,
      links: [website("komugi.example")],
      status: { kind: "awaitingConfirmation", place: P2.place },
    });
    expect(await find(U1, storeId(2))).not.toBeNull();
  });

  it("TC-bookmark-saveStoreByUrl-03 makes a store that nothing is known about", async () => {
    await seed([]);
    const id = storeId(3);
    expect(
      await run("https://instagram.com/no_place_shop", {
        in: world({ newId: id }),
      }),
    ).toEqual({ kind: "Saved", storeId: id, created: true, isPublic: false });
    expect(await stored(id)).toMatchObject({
      kind: "draft",
      name: null,
      profile: null,
      status: { kind: "awaitingAddress" },
    });
    expect(await find(U1, id)).not.toBeNull();
  });

  it("TC-bookmark-saveStoreByUrl-04 saves the store that has the link", async () => {
    await seed([listed()]);
    expect(await run("https://instagram.com/Hinata_Cafe?hl=ja")).toEqual({
      kind: "Saved",
      storeId: S1,
      created: false,
      isPublic: true,
    });
    expect(await find()).not.toBeNull();
    expect(await holderOf(hinata.key)).toEqual(listed());
    expect(await stored(storeId(9))).toBeNull();
  });

  it("TC-bookmark-saveStoreByUrl-05 lists a waiting store with the second save", async () => {
    await seed([waiting()], [save(2, 1)]);
    expect(await run(HINATA)).toEqual({
      kind: "Saved",
      storeId: S1,
      created: false,
      isPublic: true,
    });
    expect(await stored()).toMatchObject(AWAITING_REVIEW);
    expect(await counts()).toEqual({ saved: 2, visited: 0 });
  });

  it("TC-bookmark-saveStoreByUrl-06 lists a waiting store that two save at once", async () => {
    await seed([waiting()]);
    const results = await Promise.all([run(HINATA), run(HINATA, { user: U2 })]);
    for (const result of results) {
      expect(result).toMatchObject({
        kind: "Saved",
        storeId: S1,
        created: false,
      });
    }
    expect(await stored()).toMatchObject(AWAITING_REVIEW);
    expect(await counts()).toEqual({ saved: 2, visited: 0 });
  });

  it("TC-bookmark-saveStoreByUrl-07 saves a store that another made meanwhile", async () => {
    await seed([]);
    const real = container();
    const bytes = new Uint8Array([0xff, 0xd8, 0xff]);
    const icon = unwrap(await real.images.put(bytes, "image/jpeg"));
    const accounts = { hinata_cafe: PROFILE };
    const taking = (key: typeof icon, newId: StoreId) => ({
      ...world({ accounts, newId }),
      images: { ...real.images, putFromUrl: async () => ok(key) },
    });
    const first = beforeScope(taking(icon, storeId(9)), () =>
      run(HINATA, { user: U2, in: taking(imageKey("K2"), S1) }),
    );
    expect(await run(HINATA, { in: first })).toMatchObject({
      kind: "Saved",
      storeId: S1,
      created: false,
    });
    expect(await holderOf(hinata.key)).toMatchObject({
      id: S1,
      profile: { iconKey: "K2" },
    });
    expect(await stored(storeId(9))).toBeNull();
    expect(await counts()).toEqual({ saved: 2, visited: 0 });
    // The icon stays, and no store refers to it.
    expect(await real.images.read(icon)).toEqual(bytes);
    expect(await repositories.stores.isImageReferenced(icon)).toBe(false);
  });

  it("TC-bookmark-saveStoreByUrl-08 leaves an earlier save as it is", async () => {
    await seed([listed()], [save(1, 1)]);
    expect(await run(HINATA)).toEqual({
      kind: "AlreadySaved",
      storeId: S1,
      isPublic: true,
    });
    expect(await find()).toEqual(save(1, 1));
    expect(await stored()).toEqual(listed());
  });

  it("TC-bookmark-saveStoreByUrl-09 refuses what is no URL", async () => {
    await seed([]);
    expect(await run("喫茶ひなた")).toEqual({ kind: "InvalidUrl" });
    expect(await repositories.saves.listByUser(U1)).toEqual([]);
    expect(await stored(storeId(9))).toBeNull();
  });

  const komugi = (overrides = {}) =>
    draftStore(
      1,
      { kind: "awaitingConfirmation", place: place() },
      {
        name: storeName("パン屋こむぎ"),
        links: [website("komugi.example")],
        placeRef: placeRef("PR2"),
        ...overrides,
      },
    );

  it("TC-bookmark-saveStoreByUrl-11 adds an account to the store at its place and lists it", async () => {
    await seed([komugi()], [save(2, 1)]);
    const used = world({
      accounts: {
        komugi_bakery: {
          displayName: "パン屋こむぎ",
          bio: null,
          iconUrl: null,
        },
      },
      places: [match("PR2", "パン屋こむぎ")],
    });
    expect(
      await run("https://instagram.com/komugi_bakery", { in: used }),
    ).toEqual({ kind: "Saved", storeId: S1, created: false, isPublic: true });
    expect(await stored()).toMatchObject({
      links: [website("komugi.example"), instagram("komugi_bakery")],
      favored: true,
      ...AWAITING_REVIEW,
    });
  });

  it("TC-bookmark-saveStoreByUrl-12 refuses a rejected store", async () => {
    const rejected = draftStore(
      1,
      { kind: "rejected", place: null },
      { links: [hinata] },
    );
    await seed([rejected]);
    await change(rejected);
    unwrap(await repositories.stores.save(rejected, 2));
    expect(await run(HINATA)).toEqual({ kind: "NotSavable" });
    expect(await find()).toBeNull();
    expect(await stored()).toEqual({ ...rejected, version: 3 });
  });

  it("TC-bookmark-saveStoreByUrl-13 saves the store at the place of the link", async () => {
    const store = listed({ placeRef: placeRef("PR1") });
    await seed([store]);
    await change(store);
    const used = world({ places: [match("PR1", "喫茶ひなた")] });
    expect(
      await run("https://hinata.example/", { in: used, name: "喫茶ひなた" }),
    ).toEqual({ kind: "Saved", storeId: S1, created: false, isPublic: true });
    expect(await find()).not.toBeNull();
    expect(await stored(storeId(9))).toBeNull();
    const site = website("hinata.example");
    expect(await holderOf(site.key)).toEqual({
      ...store,
      links: [hinata, site],
      version: 3,
    });
  });

  it("TC-bookmark-saveStoreByUrl-14 refuses a review site", async () => {
    await seed([]);
    expect(
      await run("https://s.tabelog.com/tokyo/A1311/A131105/13000001/"),
    ).toEqual({ kind: "InvalidUrl" });
    expect(await repositories.saves.listByUser(U1)).toEqual([]);
    expect(await stored(storeId(9))).toBeNull();
  });

  it("TC-bookmark-saveStoreByUrl-15 tells an earlier save of a store that has withdrawn", async () => {
    await seed([listed()], [save(1, 1)]);
    await change({ ...listed(), ...WITHDRAWN });
    expect(await run(HINATA)).toEqual({
      kind: "AlreadySaved",
      storeId: S1,
      isPublic: false,
    });
    expect(await find()).toEqual(save(1, 1));
  });

  it("TC-bookmark-saveStoreByUrl-17 conflicts when the store loses the link meanwhile", async () => {
    const site = website("hinata.example");
    const store = listed({ links: [hinata, site] });
    await seed([store]);
    await change(store);
    unwrap(await repositories.stores.save(store, 2));
    const input = { admin: A1, storeId: S1, version: 3, key: hinata.key };
    const used = beforeScope(world(), async () =>
      expect(await removeStoreLink({ container: world(), input })).toEqual({
        kind: "Removed",
      }),
    );
    expect(await run(HINATA, { in: used })).toEqual({ kind: "Conflict" });
    expect(await find()).toBeNull();
    expect(await holderOf(hinata.key)).toBeNull();
    expect(await stored()).toMatchObject({ links: [site] });
  });

  it("makes no store for a guest who became part of an account", async () => {
    await seedGoneGuest();
    const user = userId(8);
    expect(await run(HINATA, { user })).toEqual({ kind: "UnknownUser" });
    expect(await stored(storeId(9))).toBeNull();
  });

  it("adds nothing to a store that it can't save", async () => {
    const store = {
      ...listed({ placeRef: placeRef("PR1") }),
      ...WITHDRAWN,
    } as ReturnType<typeof listed>;
    await seed([store]);
    const used = world({ places: [match("PR1", "喫茶ひなた")] });
    expect(
      await run("https://hinata.example/", { in: used, name: "喫茶ひなた" }),
    ).toEqual({ kind: "NotSavable" });
    expect(await stored()).toEqual(store);
  });

  it("TC-bookmark-saveStoreByUrl-18 tells the profiles of Facebook apart", async () => {
    await seed([]);
    const page = "https://www.facebook.com/profile.php?id=";
    await run(`${page}100011`, { user: U2, in: world({ newId: S1 }) });
    expect(await stored()).toMatchObject({ kind: "draft" });
    expect(await run(`${page}100022&ref=share`)).toEqual({
      kind: "Saved",
      storeId: storeId(9),
      created: true,
      isPublic: false,
    });
    expect(
      (await holderOf("website:facebook.com/profile.php?id=100022"))?.id,
    ).toBe(storeId(9));
  });

  it("adds what was found to a store that got the link meanwhile", async () => {
    const lost = draftStore(
      1,
      { kind: "awaitingAddress" },
      { name: null, links: [website("a.example")] },
    );
    await seed([lost]);
    const used = beforeScope(
      world({
        accounts: { hinata_cafe: PROFILE },
        places: [match("PR1", "Hinata Cafe")],
      }),
      () => change({ ...lost, links: [hinata] }),
    );
    expect(await run(HINATA, { in: used })).toMatchObject({
      kind: "Saved",
      storeId: S1,
      isPublic: true,
    });
    expect(await stored()).toMatchObject({ name: "Hinata Cafe" });
  });

  it("saves the store that holds the link before the one at its place", async () => {
    await seed([
      listed({ links: [website("a.example")], placeRef: placeRef("PR1") }),
    ]);
    const used = beforeScope(
      world({ places: [match("PR1", "喫茶ひなた")] }),
      () =>
        repositories.stores.save(
          publishedStore(2, "Sol", { links: [hinata] }),
          null,
        ),
    );
    expect(await run(HINATA, { in: used, name: "喫茶ひなた" })).toMatchObject({
      kind: "Saved",
      storeId: storeId(2),
      created: false,
    });
    expect(await stored()).toMatchObject({ links: [website("a.example")] });
  });

  it("asks for the place near where the user looks", async () => {
    await seed([]);
    const near = point(35, 139);
    const hints: PlaceHint[] = [];
    const used = world({ accounts: "unavailable" });
    const places = {
      ...used.places,
      lookup: async (hint: PlaceHint) => {
        hints.push(hint);
        return ok(null);
      },
    };
    const input = { name: "喫茶ひなた", address: "谷中1-1", near };
    await run(HINATA, { in: { ...used, places }, ...input });
    expect(hints).toEqual([{ ...input, text: null }]);
    expect(await stored(storeId(9))).toMatchObject({ name: "喫茶ひなた" });
  });
});
