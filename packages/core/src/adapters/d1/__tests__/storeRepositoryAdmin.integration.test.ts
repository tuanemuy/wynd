import type {
  DraftStatus,
  PublishedStore,
  Store,
} from "@repo/core/domain/store/entity";
import { StoreProfile } from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";
import {
  AWAITING_REVIEW,
  addStore,
  at,
  CLOSED,
  draftStore,
  failure,
  I1,
  imageKey,
  instagram,
  mergedStore,
  ownership,
  place,
  publishedStore,
  race,
  repositories,
  storeId,
  storeName,
  unitsOfWork,
  unwrap,
  WITHDRAWN,
} from "./fixtures";

const { stores } = repositories;

const REJECTED: DraftStatus = { kind: "rejected", place: place() };
const NO_ADDRESS: DraftStatus = { kind: "awaitingAddress" };

const numberOf = (id: string) => Number(id.slice(-12));
const numbers = (found: readonly Readonly<{ id: string }>[]) =>
  found.map(({ id }) => numberOf(id));
const add = async (...given: Store[]) => {
  for (const store of given) await addStore(store);
};
const change = async (store: Store) => unwrap(await stores.save(store, 1));

const named = (n: number, name: string, links = [instagram(`store${n}`)]) =>
  draftStore(n, undefined, {
    name: storeName(name),
    links: links as [ReturnType<typeof instagram>],
  });

const waiting = (n: number, createdAt = at("10:00")) =>
  draftStore(n, undefined, { createdAt });
const minute = (n: number) => new Date(at("10:00").getTime() + n * 60_000);

const owned = (
  n: number,
  handle: string,
  verified: PublishedStore["ownership"] = ownership(handle),
  status: Exclude<PublishedStore["status"], { review: "awaitingReview" }> = {
    kind: "listed",
    review: "settled",
  },
) =>
  publishedStore(
    n,
    "Luna",
    { links: [instagram(handle)] },
    { status, ownership: verified },
  );

const profile = (key: string) =>
  unwrap(StoreProfile.create({ iconKey: imageKey(key), bio: null }));

describe("StoreRepository.listMergedInto", () => {
  it("TC-ports-storeRepository-34 lists the stores merged into one", async () => {
    await add(...[1, 2, 3, 4, 5].map((n) => publishedStore(n)));
    await change(mergedStore(1, 5));
    await change(mergedStore(2, 5));
    await change(mergedStore(3, 4));
    const found = await stores.listMergedInto(storeId(5));
    expect([...found].sort()).toEqual([storeId(1), storeId(2)]);
  });

  it("TC-ports-storeRepository-35 lists none", async () => {
    await add(publishedStore(1));
    expect(await stores.listMergedInto(storeId(1))).toEqual([]);
  });

  it("TC-ports-storeRepository-86 moves a link in one scope", async () => {
    const a = publishedStore(1, "A", { links: [instagram("a")] });
    const b = publishedStore(2, "B", { links: [instagram("b")] });
    await add(a, b);
    const grown = { ...b, links: [instagram("b"), instagram("a")] as const };
    const results = await unitsOfWork.store.run(async (tx) => [
      await tx.stores.save(mergedStore(1, 2), 1),
      await tx.stores.save(grown, 1),
    ]);
    expect(results.map(({ ok }) => ok)).toEqual([true, true]);
    expect(await stores.findById(storeId(1))).toMatchObject({ kind: "merged" });
    expect(await stores.findByLinkKey(instagram("a").key)).toEqual({
      ...grown,
      version: 2,
    });
    expect(await stores.listMergedInto(storeId(2))).toEqual([storeId(1)]);
  });
});

describe("StoreRepository.searchForAdmin", () => {
  const search = async (query: string) =>
    numbers(await stores.searchForAdmin(query, 50));
  const lunas = (count: number) =>
    Array.from({ length: count }, (_, i) =>
      named(100 - i, `Luna ${String(i + 1).padStart(2, "0")}`),
    );

  it("TC-ports-storeRepository-59 finds stores in every state", async () => {
    await add(
      draftStore(1),
      draftStore(2, NO_ADDRESS),
      draftStore(3, REJECTED),
      publishedStore(4),
      publishedStore(5, "Luna", {}, CLOSED),
      publishedStore(6, "Luna", {}, WITHDRAWN),
    );
    expect(await search("Luna")).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("TC-ports-storeRepository-60 finds a store by a part of its link", async () => {
    await add(named(1, "Sol", [instagram("luna_tokyo")]));
    expect(await search("luna_tok")).toEqual([1]);
  });

  it("TC-ports-storeRepository-61 does not mind the kana", async () => {
    await add(named(1, "カフェ ルナ"));
    expect(await search("かふぇ")).toEqual([1]);
  });

  it("TC-ports-storeRepository-62 puts them in the order of the name", async () => {
    await add(
      draftStore(1, NO_ADDRESS, { name: null, links: [instagram("luna_x")] }),
      named(2, "Luna B"),
      named(3, "Luna A"),
      named(4, "Luna A"),
      named(5, "Sol"),
    );
    expect(await search("Luna")).toEqual([3, 4, 2, 1]);
  });

  it("TC-ports-storeRepository-63 leaves out a merged store", async () => {
    await add(named(1, "Luna"), named(2, "Sol"));
    await change(mergedStore(1, 2));
    expect(await search("Luna")).toEqual([]);
  });

  it("TC-ports-storeRepository-64 finds nothing", async () => {
    await add(named(1, "Sol"));
    expect(await search("Luna")).toEqual([]);
  });

  it("TC-ports-storeRepository-65 finds only what matches", async () => {
    await add(named(1, "Luna"), named(2, "Sol"));
    expect(await search("Luna")).toEqual([1]);
  });

  it.each([
    ["TC-ports-storeRepository-66 finds as many as the limit", 50],
    ["TC-ports-storeRepository-67 finds no more than the limit", 51],
  ])("%s", async (_, stored) => {
    await add(...lunas(stored).reverse());
    const found = await stores.searchForAdmin("Luna", 50);
    expect(found.map((store) => store.name)).toEqual(
      lunas(50).map((store) => store.name),
    );
  });

  it("TC-ports-storeRepository-89 orders names whatever their width", async () => {
    await add(named(1, "Luna b"), named(2, "ＬＵＮＡ a"));
    expect(await search("luna")).toEqual([2, 1]);
  });

  it("TC-ports-storeRepository-95 refuses a limit over 50", async () => {
    await add(named(1, "Luna"));
    await expect(stores.searchForAdmin("Luna", 51)).rejects.toThrow();
  });

  it("TC-ports-storeRepository-108 finds a link whatever the width", async () => {
    await add(named(1, "Sol", [instagram("luna_tokyo")]));
    expect(await search("ＬＵＮＡ_TOK")).toEqual([1]);
  });

  it("TC-ports-storeRepository-119 takes the two ke for one in a name", async () => {
    await add(named(1, "市ヶ谷珈琲"), named(2, "市ケ谷珈琲"));
    expect(await search("市ヶ谷")).toEqual([2, 1]);
    expect(await search("市ケ谷")).toEqual([2, 1]);
  });

  it("returns a store once, with all its links", async () => {
    const store = named(1, "Luna", [instagram("luna_a"), instagram("luna_b")]);
    await add(store);
    expect(await stores.searchForAdmin("luna", 50)).toEqual([store]);
  });

  it.each(["%", "_"])("takes %j of the query as a letter", async (query) => {
    await add(named(1, "Sol", [instagram("sol")]));
    expect(await search(query)).toEqual([]);
  });

  it("orders the names of the public search the same way", async () => {
    await add(
      publishedStore(1, "Luna b"),
      publishedStore(2, "ＬＵＮＡ a"),
      publishedStore(3, "ルナ Luna"),
      publishedStore(4, "るな Luna"),
    );
    expect(numbers(await stores.searchListedByName("luna", null, 20))).toEqual([
      2, 1, 3, 4,
    ]);
  });
});

describe("StoreRepository.listReviewQueue", () => {
  const readOn = async (cursor: string | null, limit: number) => {
    const page = await stores.listReviewQueue(cursor, limit);
    return { ids: numbers(page.stores), nextCursor: page.nextCursor };
  };

  it("TC-ports-storeRepository-68 lists the stores an admin has to see", async () => {
    await add(
      draftStore(1),
      draftStore(2, NO_ADDRESS),
      publishedStore(3, "Luna", {}, AWAITING_REVIEW),
      draftStore(4, REJECTED),
      publishedStore(5),
      publishedStore(6, "Luna", {}, CLOSED),
      publishedStore(7, "Luna", {}, WITHDRAWN),
      draftStore(8),
    );
    await change(mergedStore(8, 5));
    expect(await readOn(null, 100)).toEqual({
      ids: [1, 2, 3],
      nextCursor: null,
    });
  });

  it("TC-ports-storeRepository-69 puts the oldest first", async () => {
    await add(
      waiting(1, at("10:00")),
      waiting(2, at("09:00")),
      waiting(3, at("11:00")),
      waiting(4, at("09:00")),
    );
    expect((await readOn(null, 100)).ids).toEqual([2, 4, 1, 3]);
  });

  it("TC-ports-storeRepository-70 lists none", async () => {
    await add(publishedStore(1));
    expect(await readOn(null, 100)).toEqual({ ids: [], nextCursor: null });
  });

  it("TC-ports-storeRepository-71 lists the only one", async () => {
    await add(waiting(1));
    expect(await readOn(null, 100)).toEqual({ ids: [1], nextCursor: null });
  });

  const many = (count: number) =>
    Array.from({ length: count }, (_, i) => waiting(i + 1, minute(i)));
  const upTo = (count: number) =>
    Array.from({ length: count }, (_, i) => i + 1);

  it("TC-ports-storeRepository-72 has no more after exactly one page", async () => {
    await add(...many(100).reverse());
    expect(await readOn(null, 100)).toEqual({
      ids: upTo(100),
      nextCursor: null,
    });
  });

  it("TC-ports-storeRepository-73 reads the one after a page", async () => {
    await add(...many(101).reverse());
    const first = await readOn(null, 100);
    expect(first).toEqual({ ids: upTo(100), nextCursor: expect.any(String) });
    expect(await readOn(first.nextCursor, 100)).toEqual({
      ids: [101],
      nextCursor: null,
    });
  });

  it("TC-ports-storeRepository-74 reads to the end", async () => {
    await add(...many(5));
    const pages: number[][] = [];
    let cursor: string | null = null;
    do {
      const page = await readOn(cursor, 2);
      pages.push(page.ids);
      cursor = page.nextCursor;
    } while (cursor !== null);
    expect(pages).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("reads on among stores of one time", async () => {
    await add(...[1, 2, 3].map((n) => waiting(n)));
    const first = await readOn(null, 2);
    expect(first.ids).toEqual([1, 2]);
    expect((await readOn(first.nextCursor, 2)).ids).toEqual([3]);
  });

  it("TC-ports-storeRepository-96 refuses a limit over 100", async () => {
    await add(waiting(1));
    await expect(stores.listReviewQueue(null, 101)).rejects.toThrow();
  });

  it("TC-ports-storeRepository-109 skips none when one leaves the queue", async () => {
    await add(...many(4));
    const { ids, nextCursor } = await readOn(null, 2);
    expect(ids).toEqual([1, 2]);
    await change({ ...waiting(2, minute(1)), status: REJECTED });
    expect(await readOn(nextCursor, 2)).toEqual({
      ids: [3, 4],
      nextCursor: null,
    });
  });

  it("refuses a cursor that is not one of its own", async () => {
    await expect(stores.listReviewQueue("x", 1)).rejects.toThrow("cursor");
  });
});

describe("the images of StoreRepository", () => {
  const [K1, K2, K3] = [imageKey("K1"), imageKey("K2"), imageKey("K3")];

  it("TC-ports-storeRepository-75 knows the icon of a listed store", async () => {
    await add(publishedStore(1, "Luna", { profile: profile("K1") }));
    expect(await stores.isImageReferenced(K1)).toBe(true);
  });

  it("TC-ports-storeRepository-77 knows the icon of a rejected store", async () => {
    await add(draftStore(1, REJECTED, { profile: profile("K1") }));
    expect(await stores.isImageReferenced(K1)).toBe(true);
  });

  it("TC-ports-storeRepository-78 knows what no store shows", async () => {
    await add(publishedStore(1, "Luna", { profile: profile("K1") }));
    expect(await stores.isImageReferenced(K3)).toBe(false);
  });

  it("TC-ports-storeRepository-106 knows the photo of an owner", async () => {
    await add(owned(1, "owner1", ownership("owner1", I1, K2)));
    expect(await stores.isImageReferenced(K2)).toBe(true);
  });

  it("TC-ports-storeRepository-107 forgets a photo that was taken off", async () => {
    await add(owned(1, "owner1", ownership("owner1", I1, K2)));
    await change(owned(1, "owner1"));
    expect(await stores.isImageReferenced(K2)).toBe(false);
  });
});

describe("the owners of StoreRepository", () => {
  const idOf = async () => (await stores.findByOwner(I1))?.id ?? null;

  it("TC-ports-storeRepository-97 finds the store of an owner", async () => {
    const store = owned(1, "owner1");
    await add(store);
    expect(await stores.findByOwner(I1)).toEqual(store);
  });

  it("TC-ports-storeRepository-98 finds no store that is not verified", async () => {
    await add(owned(1, "owner1", null));
    expect(await idOf()).toBeNull();
  });

  it("TC-ports-storeRepository-99 finds a withdrawn store", async () => {
    await add(
      owned(1, "owner1", undefined, { kind: "withdrawn", wasClosed: false }),
    );
    expect(await idOf()).toBe(storeId(1));
  });

  it("tells apart owners of other accounts", async () => {
    await add(
      owned(1, "a", ownership("a", { ...I1, accountId: "000" })),
      owned(2, "owner1"),
    );
    expect(await idOf()).toBe(storeId(2));
  });

  const seedTwo = () => add(owned(1, "owner1"), owned(2, "owner1b", null));

  it("TC-ports-storeRepository-101 refuses an owner of another store", async () => {
    await seedTwo();
    expect(await stores.save(owned(2, "owner1b"), 1)).toEqual(
      failure("OwnerConflict", { storeId: storeId(1) }),
    );
    expect(await stores.findById(storeId(2))).toEqual(
      owned(2, "owner1b", null),
    );
    expect(await idOf()).toBe(storeId(1));
  });

  it("TC-ports-storeRepository-102 takes an owner that was let go", async () => {
    await seedTwo();
    await change(owned(1, "owner1", null));
    await change(owned(2, "owner1b"));
    expect(await idOf()).toBe(storeId(2));
  });

  it("TC-ports-storeRepository-105 gives an owner to one of two stores", async () => {
    await add(owned(1, "owner1", null), owned(2, "owner1b", null));
    const { winner, loser, results } = await race(
      stores.save(owned(1, "owner1"), 1),
      stores.save(owned(2, "owner1b"), 1),
    );
    expect(results[winner]).toMatchObject({ ok: true });
    expect(results[loser]).toEqual(
      failure("OwnerConflict", { storeId: storeId(winner + 1) }),
    );
    expect(await idOf()).toBe(storeId(winner + 1));
  });
});
