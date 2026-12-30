import {
  AWAITING_REVIEW,
  addStore,
  bounds,
  CLOSED,
  draftStore,
  imageKey,
  instagram,
  LISTED,
  mergedStore,
  ownership,
  publishedStore,
  repositories,
  storeId,
  storeName,
  WITHDRAWN,
  website,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import type {
  DraftStatus,
  Publication,
  Store,
} from "@repo/core/domain/store/entity";
import type { LinkKey } from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";
import { A1, BY_ADMIN, byOwner, X, Y } from "../../__tests__/actors";
import { closeStore } from "../closeStore";
import { markStoreReviewed } from "../markStoreReviewed";
import { registerStore } from "../registerStore";
import { rejectStore } from "../rejectStore";
import { removeStoreLink } from "../removeStoreLink";
import { reopenStore } from "../reopenStore";
import { revokeStoreOwnership } from "../revokeStoreOwnership";
import type { StoreFactsInput } from "../storeFacts";
import {
  addAt,
  IN_YANAKA,
  locating,
  NEZU,
  nezu,
  ofX,
  S,
  stored,
  YANAKA,
  yanaka,
} from "./world";

const container = locating();
const input = { admin: A1, storeId: S };

const waiting: DraftStatus = { kind: "awaitingConfirmation", place: yanaka };
const minato = { name: storeName("港珈琲") };
const verified = (
  status: Exclude<Publication["status"], { review: "awaitingReview" }> = {
    kind: "listed",
    review: "settled",
  },
) =>
  publishedStore(
    1,
    "Luna",
    { links: [instagram(X.handle)] },
    { status, ownership: ofX() },
  );
const SETTLED = { status: { kind: "listed", review: "settled" } };

/** Tells that the store is as it was given. */
const expectUnchanged = async (store: Store) =>
  expect(await stored(store.id)).toEqual(store);

describe("registerStore", () => {
  const register = (
    version: number,
    facts: StoreFactsInput | null = null,
    used = container,
  ) => registerStore({ container: used, input: { ...input, version, facts } });
  const facts = { name: "港珈琲", address: YANAKA, category: "cafe" } as const;

  it("TC-store-registerStore-01 lists a store awaiting confirmation", async () => {
    await addAt(draftStore(1, waiting), 2);
    expect(await register(2)).toEqual({ kind: "Registered" });
    expect(await stored()).toEqual({
      ...publishedStore(1, "Luna", { place: yanaka }),
      version: 3,
    });
  });

  it("TC-store-registerStore-02 lists a rejected store after all", async () => {
    await addAt(draftStore(1, { kind: "rejected", place: yanaka }), 4);
    expect(await register(4)).toEqual({ kind: "Registered" });
    expect(await stored()).toMatchObject({ kind: "published", ...SETTLED });
  });

  it("TC-store-registerStore-03 needs an address", async () => {
    const store = await addAt(draftStore(1, { kind: "awaitingAddress" }), 1);
    expect(await register(1)).toEqual({ kind: "MissingFacts" });
    await expectUnchanged(store);
  });

  it("TC-store-registerStore-04 leaves a store that has withdrawn alone", async () => {
    const store = await addAt(publishedStore(1, "Luna", {}, WITHDRAWN), 7);
    expect(await register(7)).toEqual({ kind: "NotRegistrable" });
    await expectUnchanged(store);
  });

  it("TC-store-registerStore-07 finds no store that was merged", async () => {
    const target = draftStore(2);
    await addStore(target);
    await addAt(mergedStore(1, 2), 2);
    expect(await register(2)).toEqual({ kind: "NotFound" });
    await expectUnchanged(target);
  });

  it("TC-store-registerStore-08 lists a store with the typed address", async () => {
    await addStore(draftStore(1, { kind: "awaitingAddress" }, { name: null }));
    expect(await register(1, facts)).toEqual({ kind: "Registered" });
    expect(await stored()).toMatchObject({
      kind: "published",
      ...SETTLED,
      name: "港珈琲",
      place: { address: YANAKA, location: IN_YANAKA },
      category: "cafe",
    });
  });

  it.each([
    [{ ...facts, name: " " }, "InvalidName"],
    [{ ...facts, name: "a".repeat(101) }, "InvalidName"],
    [{ ...facts, address: "" }, "InvalidAddress"],
    [{ ...facts, address: "a".repeat(201) }, "InvalidAddress"],
    [{ ...facts, address: "どこにもない町1-1" }, "AddressNotFound"],
  ])("refuses %o with %s", async (typed, kind) => {
    const store = await addStore(draftStore(1, { kind: "awaitingAddress" }));
    expect(await register(1, typed)).toEqual({ kind });
    await expectUnchanged(store);
  });

  it("registers nothing while no address can be located", async () => {
    const store = await addStore(draftStore(1, { kind: "awaitingAddress" }));
    expect(await register(1, facts, locating("unavailable"))).toEqual({
      kind: "DirectoryUnavailable",
    });
    await expectUnchanged(store);
  });

  it("tells that someone else changed the store", async () => {
    const store = await addAt(draftStore(1), 2);
    expect(await register(1)).toEqual({ kind: "VersionConflict" });
    await expectUnchanged(store);
  });

  it("lets one of two admins who open the same store win", async () => {
    await addStore(draftStore(1, waiting));
    const results = await Promise.all([
      register(1),
      rejectStore({ container, input: { ...input, version: 1 } }),
    ]);
    const kinds = results.map(({ kind }) => kind);
    expect(kinds.filter((kind) => kind === "VersionConflict")).toHaveLength(1);
    expect(await stored()).toMatchObject({ version: 2 });
  });
});

describe("rejectStore", () => {
  const reject = (version: number) =>
    rejectStore({ container, input: { ...input, version } });

  it("TC-store-rejectStore-01 keeps the name and the place", async () => {
    const store = await addStore(draftStore(1, waiting, minato));
    expect(await reject(1)).toEqual({ kind: "Rejected" });
    expect(await stored()).toEqual({
      ...store,
      status: { kind: "rejected", place: yanaka },
      version: 2,
    });
  });

  it("TC-store-rejectStore-02 takes a listed store down", async () => {
    await addAt(publishedStore(1, "港珈琲", { place: yanaka }), 5);
    expect(await reject(5)).toEqual({ kind: "Rejected" });
    expect(await stored()).toEqual({
      ...draftStore(1, { kind: "rejected", place: yanaka }, minato),
      version: 6,
    });
    const nearby = await repositories.stores.listListedInBounds(
      bounds(35, 139, 36, 140),
      IN_YANAKA,
      null,
      500,
    );
    expect(nearby.stores).toEqual([]);
  });

  it.each([
    ["TC-store-rejectStore-03 leaves a verified store alone", verified(), 3],
    [
      "TC-store-rejectStore-07 does not reject twice",
      draftStore(1, { kind: "rejected", place: yanaka }),
      2,
    ],
    [
      "TC-store-rejectStore-08 leaves a store that has withdrawn alone",
      publishedStore(1, "Luna", {}, WITHDRAWN),
      5,
    ],
  ])("%s", async (_, given, version) => {
    const store = await addAt(given, version);
    expect(await reject(version)).toEqual({ kind: "NotRejectable" });
    await expectUnchanged(store);
  });

  it("rejects a store without an address", async () => {
    await addStore(draftStore(1, { kind: "awaitingAddress" }));
    expect(await reject(1)).toEqual({ kind: "Rejected" });
    expect(await stored()).toMatchObject({
      status: { kind: "rejected", place: null },
    });
  });
});

describe("markStoreReviewed", () => {
  const review = (version: number, facts: StoreFactsInput | null = null) =>
    markStoreReviewed({ container, input: { ...input, version, facts } });

  it("TC-store-markStoreReviewed-01 takes the store out of the queue", async () => {
    const store = await addStore(
      publishedStore(1, "Luna", {}, AWAITING_REVIEW),
    );
    expect(await review(1)).toEqual({ kind: "Reviewed" });
    expect(await stored()).toEqual({ ...store, ...LISTED, version: 2 });
    const queue = await repositories.stores.listReviewQueue(null, 100);
    expect(queue.stores).toEqual([]);
  });

  it.each([
    ["TC-store-markStoreReviewed-02 has nothing to review", publishedStore(1)],
    ["has nothing to review of a draft", draftStore(1)],
  ])("%s", async (_, given) => {
    const store = await addAt(given, 4);
    expect(await review(4)).toEqual({ kind: "NotAwaitingReview" });
    await expectUnchanged(store);
  });

  it("TC-store-markStoreReviewed-05 corrects the store as well", async () => {
    await addStore(
      publishedStore(1, "Minato", { place: yanaka }, AWAITING_REVIEW),
    );
    const facts = { name: "港珈琲", address: NEZU, category: "cafe" } as const;
    expect(await review(1, facts)).toEqual({ kind: "Reviewed" });
    expect(await stored()).toMatchObject({
      ...SETTLED,
      name: "港珈琲",
      place: nezu,
      category: "cafe",
    });
  });

  it("refuses an unknown address", async () => {
    const store = await addStore(
      publishedStore(1, "Luna", {}, AWAITING_REVIEW),
    );
    const facts = { name: "a", address: "どこか1", category: "bar" } as const;
    expect(await review(1, facts)).toEqual({ kind: "AddressNotFound" });
    await expectUnchanged(store);
  });
});

describe("closeStore", () => {
  const close = (version: number, manager = BY_ADMIN) =>
    closeStore({ container, input: { manager, storeId: S, version } });

  it("TC-store-closeStore-01 closes a listed store", async () => {
    const store = await addAt(publishedStore(1), 2);
    expect(await close(2)).toEqual({ kind: "Closed" });
    expect(await stored()).toEqual({ ...store, ...CLOSED, version: 3 });
  });

  it("TC-store-closeStore-02 lets the owner close it", async () => {
    await addAt(verified(), 5);
    expect(await close(5, byOwner(X))).toEqual({ kind: "Closed" });
    expect(await stored()).toMatchObject({
      status: { kind: "closed" },
      ownership: ofX(),
    });
  });

  it("TC-store-closeStore-03 leaves a store that has withdrawn alone", async () => {
    const store = await addAt(
      verified({ kind: "withdrawn", wasClosed: false }),
      6,
    );
    expect(await close(6)).toEqual({ kind: "NotClosable" });
    await expectUnchanged(store);
  });

  it("TC-store-closeStore-04 refuses another owner", async () => {
    const store = await addAt(verified(), 5);
    expect(await close(5, byOwner(Y))).toEqual({ kind: "Forbidden" });
    await expectUnchanged(store);
  });

  it("refuses an owner of a store without a verification", async () => {
    await addStore(publishedStore(1, "Luna", { links: [instagram(X.handle)] }));
    expect(await close(1, byOwner(X))).toEqual({ kind: "Forbidden" });
  });
});

describe("reopenStore", () => {
  const reopen = (version: number, manager = BY_ADMIN) =>
    reopenStore({ container, input: { manager, storeId: S, version } });

  it("TC-store-reopenStore-01 lets the owner open it again", async () => {
    await addAt(verified({ kind: "closed" }), 4);
    expect(await reopen(4, byOwner(X))).toEqual({ kind: "Reopened" });
    expect(await stored()).toMatchObject({ ...SETTLED, version: 5 });
  });

  it("TC-store-reopenStore-02 opens a store that no one verified", async () => {
    await addAt(publishedStore(1, "Luna", {}, CLOSED), 3);
    expect(await reopen(3)).toEqual({ kind: "Reopened" });
    expect(await stored()).toMatchObject(SETTLED);
  });

  it("TC-store-reopenStore-03 has nothing to open", async () => {
    const store = await addAt(publishedStore(1), 2);
    expect(await reopen(2)).toEqual({ kind: "NotReopenable" });
    await expectUnchanged(store);
  });

  it("TC-store-reopenStore-04 refuses another owner", async () => {
    const store = await addAt(verified({ kind: "closed" }), 4);
    expect(await reopen(4, byOwner(Y))).toEqual({ kind: "Forbidden" });
    await expectUnchanged(store);
  });
});

describe("removeStoreLink", () => {
  const remove = (version: number, key: string, id = S) =>
    removeStoreLink({
      container,
      input: { admin: A1, storeId: id, version, key: key as LinkKey },
    });
  const coffee = instagram("minato_coffee");
  const site = website("minato.example");
  const both = { links: [coffee, site], favored: true };

  it("TC-store-removeStoreLink-01 takes a site off", async () => {
    const store = await addAt(publishedStore(1, "Luna", both), 3);
    expect(await remove(3, site.key)).toEqual({ kind: "Removed" });
    expect(await stored()).toEqual({ ...store, links: [coffee], version: 4 });
    expect(await repositories.stores.findByLinkKey(site.key)).toBeNull();
  });

  it("TC-store-removeStoreLink-02 no longer favors the store without its account", async () => {
    await addAt(publishedStore(1, "Luna", both), 3);
    expect(await remove(3, coffee.key)).toEqual({ kind: "Removed" });
    expect(await stored()).toMatchObject({ links: [site], favored: false });
  });

  it("TC-store-removeStoreLink-03 keeps what it may not take off", async () => {
    const all = [
      await addAt(publishedStore(1, "Luna", both), 2),
      await addStore(
        draftStore(2, waiting, { links: [website("nezu.example")] }),
      ),
      await addAt(
        publishedStore(
          3,
          "Bar",
          {
            links: [
              instagram("yanaka_bar"),
              instagram("yanaka_old"),
              website("yanaka.example"),
            ],
          },
          { ...LISTED, ownership: ofX() } as Publication,
        ),
        4,
      ),
    ];
    expect([
      await remove(2, "x:minato"),
      await remove(1, "website:nezu.example", storeId(2)),
      await remove(4, "instagram:yanaka_bar", storeId(3)),
    ]).toEqual(Array(3).fill({ kind: "NotRemovable" }));
    for (const store of all) await expectUnchanged(store);
  });

  it("TC-store-removeStoreLink-05 takes an old account of a verified store off", async () => {
    const links = [instagram("yanaka_bar"), instagram("yanaka_old")];
    await addAt(
      publishedStore(1, "Bar", { links, favored: true }, {
        ...LISTED,
        ownership: ofX(),
      } as Publication),
      4,
    );
    expect(await remove(4, "instagram:yanaka_old")).toEqual({
      kind: "Removed",
    });
    expect(await stored()).toMatchObject({
      links: [instagram("yanaka_bar")],
      favored: false,
      ownership: ofX(),
    });
  });
});

describe("revokeStoreOwnership", () => {
  const revoke = (version: number) =>
    revokeStoreOwnership({ container, input: { ...input, version } });

  it("TC-store-revokeStoreOwnership-01 takes the owner and the photo off", async () => {
    const K = imageKey("K");
    const owned = {
      ...verified(),
      ownership: ownership(X.handle, X.identity, K),
    } as ReturnType<typeof verified>;
    await addAt(owned, 3);
    expect(await revoke(3)).toEqual({ kind: "Revoked" });
    expect(await stored()).toEqual({ ...owned, ...LISTED, version: 4 });
    expect(await repositories.stores.findByOwner(X.identity)).toBeNull();
    expect(await repositories.stores.isImageReferenced(K)).toBe(false);
  });

  it("TC-store-revokeStoreOwnership-02 has no owner to take off", async () => {
    const store = await addAt(publishedStore(1), 2);
    expect(await revoke(2)).toEqual({ kind: "NotRevocable" });
    await expectUnchanged(store);
  });

  it("leaves a store withdrawn", async () => {
    await addStore(verified({ kind: "withdrawn", wasClosed: true }));
    expect(await revoke(1)).toEqual({ kind: "Revoked" });
    expect(await stored()).toMatchObject({
      status: { kind: "withdrawn", wasClosed: true },
      ownership: null,
    });
  });
});
