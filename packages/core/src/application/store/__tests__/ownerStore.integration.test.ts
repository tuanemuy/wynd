import {
  AWAITING_REVIEW,
  addStore,
  draftStore,
  imageKey,
  instagram,
  LISTED,
  ownership,
  placeRef,
  publishedStore,
  repositories,
  storeId,
  storeName,
  unwrap,
  WITHDRAWN,
  website,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import type { OwnerActor } from "@repo/core/domain/shared/actor";
import type {
  DraftStatus,
  Publication,
  PublishedStore,
  Store,
} from "@repo/core/domain/store/entity";
import type { ImageStorage } from "@repo/core/domain/store/ports/imageStorage";
import type { LinkProfile } from "@repo/core/domain/store/ports/linkProfileSource";
import type { PlaceMatch } from "@repo/core/domain/store/ports/placeDirectory";
import {
  type Category,
  StoreProfile,
} from "@repo/core/domain/store/valueObject";
import { err, ok } from "@repo/core/lib/result";
import { describe, expect, it } from "vitest";
import { A1, ownerOf } from "../../__tests__/actors";
import type { Container } from "../../di/types";
import { claimStore } from "../claimStore";
import { editStoreFacts } from "../editStoreFacts";
import { findOwnerStore } from "../findOwnerStore";
import type { StoreFactsInput } from "../storeFacts";
import { unverifyStore } from "../unverifyStore";
import { verifyOwnerStore } from "../verifyOwnerStore";
import { addAt, locating, S, stored, YANAKA, yanaka } from "./world";

const X = ownerOf("1001", "minato_coffee");
const Y = ownerOf("2002", "minato_coffee");
const LINK = instagram("minato_coffee");
const N = storeId(9);
const K = imageKey("K");
const SETTLED = { status: { kind: "listed", review: "settled" } };
const verifiedBy = (
  owner: OwnerActor,
  photoKey: Parameters<typeof ownership>[2] = null,
): Publication => ({
  status: { kind: "listed", review: "settled" },
  ownership: ownership("minato_coffee", owner.identity, photoKey),
});
const OF_X = {
  identity: X.identity,
  linkKey: "instagram:minato_coffee",
  photoKey: null,
};

const published = (
  publication: Publication,
  name = "Minato",
  overrides: Partial<PublishedStore> = {},
) => publishedStore(1, name, { links: [LINK], ...overrides }, publication);

const PROFILE: LinkProfile = {
  displayName: "Minato Coffee",
  bio: "谷中の珈琲店",
  iconUrl: "https://cdn.example/icon.jpg",
  professional: true,
};
const matchOf = (
  name: string,
  categoryHint: Category | null = "cafe",
  ref = "R",
): PlaceMatch => ({
  placeRef: placeRef(ref),
  name: storeName(name),
  place: yanaka,
  categoryHint,
  links: [],
});

/** The services know these facts, and the addresses of `world`. */
function knowing(
  {
    profile = PROFILE,
    match = null,
  }: Readonly<{
    profile?: LinkProfile | "unavailable";
    match?: PlaceMatch | null;
  }> = {},
  base: Container = locating(),
): Container {
  return {
    ...base,
    idGenerator: { newId: () => N },
    profiles: {
      fetch: async () =>
        profile === "unavailable"
          ? err({ kind: "SourceUnavailable" })
          : ok(profile),
    },
    places: { ...base.places, lookup: async () => ok(match) },
    images: {
      ...base.images,
      putFromUrl: async () => ok(K),
    } satisfies ImageStorage,
  };
}
/** A promise that the test resolves. */
function signal() {
  let resolve = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve: () => resolve() };
}

const byLink = () => repositories.stores.findByLinkKey(LINK.key);
const ofX = () => repositories.stores.findByOwner(X.identity);
const expectUnchanged = async (store: Store) =>
  expect(await stored(store.id)).toEqual(store);

describe("findOwnerStore", () => {
  const find = (container: Container = knowing(), owner = X) =>
    findOwnerStore({ container, input: { owner } });

  it("TC-store-findOwnerStore-01 shows the store the owner verified", async () => {
    const profile = unwrap(
      StoreProfile.create({ iconKey: imageKey("I"), bio: "谷中の珈琲店" }),
    );
    const store = await addAt(
      published(verifiedBy(X, K), "港珈琲", { profile, place: yanaka }),
      6,
    );
    const container = knowing();
    expect(await find(container)).toEqual({
      kind: "Owned",
      store: {
        id: S,
        version: 6,
        state: "listed",
        awaitingReview: false,
        verified: true,
        name: "港珈琲",
        category: store.category,
        address: YANAKA,
        location: { lat: 35.72, lng: 139.766 },
        iconUrl: container.images.publicUrl(imageKey("I")),
        photoUrl: container.images.publicUrl(K),
        bio: "谷中の珈琲店",
        handle: "minato_coffee",
        url: LINK.url,
        links: [LINK],
      },
    });
  });

  it("TC-store-findOwnerStore-02 only finds a store to verify", async () => {
    const store = await addAt(published(LISTED), 2);
    expect(await find()).toEqual({ kind: "Claimable", storeId: S });
    await expectUnchanged(store);
  });

  it("TC-store-findOwnerStore-03 tells that another owner verified it", async () => {
    await addStore(published(verifiedBy(Y)));
    expect(await find()).toEqual({ kind: "NotClaimable", storeId: S });
  });

  it("TC-store-findOwnerStore-04 fills in a store that nobody added", async () => {
    const container = knowing({ match: matchOf("港珈琲") });
    expect(await find(container)).toEqual({
      kind: "Unregistered",
      registration: {
        storeId: null,
        name: "港珈琲",
        address: YANAKA,
        location: { lat: 35.72, lng: 139.766 },
        category: "cafe",
        iconUrl: container.images.publicUrl(K),
        bio: "谷中の珈琲店",
      },
    });
    expect(await byLink()).toBeNull();
    expect(await repositories.stores.isImageReferenced(K)).toBe(false);
  });

  it("TC-store-findOwnerStore-05 leaves out an address that nobody knows", async () => {
    const profile = { ...PROFILE, bio: null, iconUrl: null };
    expect(await find(knowing({ profile }))).toEqual({
      kind: "Unregistered",
      registration: {
        storeId: null,
        name: "Minato Coffee",
        address: null,
        location: null,
        category: "other",
        iconUrl: null,
        bio: null,
      },
    });
  });

  it("TC-store-findOwnerStore-07 starts with what the draft has", async () => {
    const store = await addStore(
      draftStore(
        1,
        { kind: "awaitingAddress" },
        { name: storeName("港珈琲"), links: [LINK] },
      ),
    );
    const container = knowing({ match: matchOf("港珈琲 谷中店") });
    expect(await find(container)).toEqual({
      kind: "Unregistered",
      registration: {
        storeId: S,
        name: "港珈琲",
        address: YANAKA,
        location: { lat: 35.72, lng: 139.766 },
        category: "cafe",
        iconUrl: container.images.publicUrl(K),
        bio: "谷中の珈琲店",
      },
    });
    await expectUnchanged(store);
  });

  it("prefers the verified store to the one with the link of today", async () => {
    await addStore(
      publishedStore(
        1,
        "前の名前の店",
        { links: [instagram("minato_old")] },
        {
          status: { kind: "withdrawn", wasClosed: false },
          ownership: ownership("minato_old", X.identity),
        },
      ),
    );
    await addStore(publishedStore(2, "今の名前の店", { links: [LINK] }));
    expect(await find()).toMatchObject({ kind: "Owned", store: { id: S } });
  });
});

describe("verifyOwnerStore", () => {
  const verify = (owner = X, container: Container = knowing()) =>
    verifyOwnerStore({ container, input: { owner } });
  const VERIFIED = { kind: "Verified", storeId: S };

  it("TC-store-verifyOwnerStore-01 verifies and settles the store", async () => {
    const store = await addAt(published(AWAITING_REVIEW), 2);
    expect(await verify()).toEqual(VERIFIED);
    expect(await stored()).toEqual({
      ...store,
      ...SETTLED,
      ownership: OF_X,
      version: 3,
    });
  });

  it("TC-store-verifyOwnerStore-02 leaves a verified store as it is", async () => {
    const store = await addAt(published(verifiedBy(X, K)), 3);
    expect(await verify(ownerOf("1001", "minato_new"))).toEqual(VERIFIED);
    await expectUnchanged(store);
  });

  it("TC-store-verifyOwnerStore-03 does not register a draft", async () => {
    const store = await addStore(draftStore(1, undefined, { links: [LINK] }));
    expect(await verify()).toEqual({ kind: "Unregistered" });
    await expectUnchanged(store);
  });

  it("TC-store-verifyOwnerStore-05 leaves the store to its owner", async () => {
    const store = await addStore(published(verifiedBy(Y)));
    expect(await verify()).toEqual({ kind: "NotClaimable", storeId: S });
    await expectUnchanged(store);
  });

  it("TC-store-verifyOwnerStore-06 verifies a withdrawn store", async () => {
    await addStore(published(WITHDRAWN));
    expect(await verify()).toEqual(VERIFIED);
    expect(await stored()).toMatchObject({
      status: WITHDRAWN.status,
      ownership: OF_X,
    });
  });

  it("TC-store-verifyOwnerStore-07 verifies once when it is asked twice", async () => {
    await addStore(published(LISTED));
    expect(await Promise.all([verify(), verify()])).toEqual([
      VERIFIED,
      VERIFIED,
    ]);
    expect(await ofX()).toMatchObject({ id: S, ownership: OF_X, version: 2 });
  });

  it("TC-store-verifyOwnerStore-09 verifies the store as it was corrected meanwhile", async () => {
    await addAt(published(LISTED, "Minato", { place: yanaka }), 2);
    const container = knowing();
    const read = signal();
    const corrected = signal();
    const { store } = container.unitsOfWork;
    // The scope of the owner reads the store, and the admin commits first.
    const interrupted: typeof store = {
      run: (work) =>
        store.run(async (tx) => {
          const result = await work(tx);
          read.resolve();
          await corrected.promise;
          return result;
        }),
    };
    const verifying = verify(X, {
      ...container,
      unitsOfWork: { ...container.unitsOfWork, store: interrupted },
    });
    await read.promise;
    expect(
      await editStoreFacts({
        container,
        input: {
          manager: { kind: "admin", admin: A1 },
          storeId: S,
          version: 2,
          name: "港珈琲",
          address: YANAKA,
          category: "cafe",
        },
      }),
    ).toEqual({ kind: "Updated" });
    corrected.resolve();
    expect(await verifying).toEqual(VERIFIED);
    expect(await stored()).toMatchObject({
      name: "港珈琲",
      ownership: OF_X,
      version: 4,
    });
  });
});

describe("claimStore", () => {
  const FACTS: StoreFactsInput = {
    name: "港珈琲",
    address: YANAKA,
    category: "cafe",
  };
  const claim = (
    container: Container = knowing(),
    typed: Partial<StoreFactsInput> = {},
  ) => claimStore({ container, input: { owner: X, ...FACTS, ...typed } });

  it("TC-store-claimStore-01 registers a new store of its owner", async () => {
    const match = matchOf("別の名前", "food");
    expect(await claim(knowing({ match }))).toEqual({
      kind: "Registered",
      storeId: N,
    });
    expect(await stored(N)).toEqual({
      id: N,
      kind: "published",
      ...SETTLED,
      name: "港珈琲",
      place: yanaka,
      category: "cafe",
      links: [LINK],
      profile: { iconKey: K, bio: "谷中の珈琲店" },
      placeRef: "R",
      favored: true,
      ownership: OF_X,
      createdAt: expect.any(Date),
      version: 1,
    });
  });

  it("TC-store-claimStore-02 registers the draft that is there", async () => {
    const waiting: DraftStatus = {
      kind: "awaitingConfirmation",
      place: yanaka,
    };
    const links = [LINK, website("minato.example")] as const;
    const profile = unwrap(
      StoreProfile.create({ iconKey: imageKey("K1"), bio: "谷中の珈琲店" }),
    );
    const store = await addStore(
      draftStore(1, waiting, { name: storeName("Minato"), links, profile }),
    );
    const container = knowing({
      profile: { ...PROFILE, bio: "別の紹介文" },
      match: matchOf("別の名前", "food", "R2"),
    });
    expect(await claim(container)).toEqual({ kind: "Registered", storeId: S });
    expect(await stored()).toEqual({
      ...store,
      kind: "published",
      ...SETTLED,
      name: "港珈琲",
      place: yanaka,
      category: "cafe",
      links,
      profile,
      placeRef: "R2",
      favored: true,
      ownership: OF_X,
      version: 2,
    });
    expect(await byLink()).toMatchObject({ id: S });
    expect(await stored(N)).toBeNull();
  });

  it("TC-store-claimStore-03 keeps the store the owner has", async () => {
    const store = await addAt(published(verifiedBy(X)), 5);
    expect(await claim()).toEqual({ kind: "AlreadyOwned", storeId: S });
    await expectUnchanged(store);
    expect(await stored(N)).toBeNull();
  });

  it("TC-store-claimStore-05 needs a name", async () => {
    expect(await claim(knowing(), { name: "" })).toEqual({
      kind: "InvalidName",
    });
    expect(await byLink()).toBeNull();
  });

  it("needs an address", async () => {
    expect(await claim(knowing(), { address: " " })).toEqual({
      kind: "InvalidAddress",
    });
    expect(await byLink()).toBeNull();
  });

  it("TC-store-claimStore-07 refuses an address that is nowhere", async () => {
    expect(await claim(knowing(), { address: "どこにもない町1-1" })).toEqual({
      kind: "AddressNotFound",
    });
    expect(await byLink()).toBeNull();
  });

  it("registers nothing while no address can be located", async () => {
    const container = knowing({}, locating("unavailable"));
    expect(await claim(container)).toEqual({ kind: "DirectoryUnavailable" });
    expect(await byLink()).toBeNull();
  });

  it("asks where the address is also when the draft has it", async () => {
    await addStore(
      draftStore(
        1,
        { kind: "awaitingConfirmation", place: yanaka },
        { links: [LINK] },
      ),
    );
    const container = knowing({}, locating({}));
    expect(await claim(container)).toEqual({ kind: "AddressNotFound" });
  });

  it("TC-store-claimStore-08 leaves a store with a page to its verification", async () => {
    const store = await addAt(published(AWAITING_REVIEW), 3);
    expect(await claim()).toEqual({ kind: "AlreadyPublished", storeId: S });
    await expectUnchanged(store);
    expect(await stored(N)).toBeNull();
  });

  it("TC-store-claimStore-10 registers one store when it is asked twice", async () => {
    let made = 8;
    const container: Container = {
      ...knowing(),
      idGenerator: {
        newId: () => {
          made += 1;
          return storeId(made);
        },
      },
    };
    const results = await Promise.all([claim(container), claim(container)]);
    const store = await ofX();
    if (!store) throw new Error("Expected a store");
    expect(results.map(({ kind }) => kind).sort()).toEqual([
      "AlreadyOwned",
      "Registered",
    ]);
    for (const result of results) {
      expect(result).toMatchObject({ storeId: store.id });
    }
    expect(await byLink()).toEqual(store);
    const both = await repositories.stores.findManyByIds([
      storeId(9),
      storeId(10),
    ]);
    expect(both).toEqual([store]);
  });

  it("TC-store-claimStore-11 leaves the store of another owner", async () => {
    const store = await addAt(published(verifiedBy(Y)), 3);
    expect(await claim()).toEqual({ kind: "AlreadyPublished", storeId: S });
    await expectUnchanged(store);
    expect(await stored(N)).toBeNull();
  });

  it("TC-store-claimStore-12 favors the store without a profile", async () => {
    const container = knowing({ profile: "unavailable" });
    expect(await claim(container)).toEqual({ kind: "Registered", storeId: N });
    expect(await stored(N)).toMatchObject({ favored: true, profile: null });
  });
});

it("TC-store-unverifyStore-02 lets the owner verify the store again", async () => {
  const store = await addStore(published(verifiedBy(X)));
  const container = knowing();
  expect(
    await unverifyStore({
      container,
      input: { owner: X, storeId: S, version: 1 },
    }),
  ).toEqual({ kind: "Released" });
  expect(await findOwnerStore({ container, input: { owner: X } })).toEqual({
    kind: "Claimable",
    storeId: S,
  });
  await expectUnchanged({ ...store, ownership: null, version: 2 } as Store);
});
