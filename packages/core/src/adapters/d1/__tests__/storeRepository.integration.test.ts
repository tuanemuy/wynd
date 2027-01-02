import { env } from "cloudflare:test";
import type { GeoPoint } from "@repo/core/domain/shared/geo";
import type { StoreId } from "@repo/core/domain/shared/id";
import type { Store } from "@repo/core/domain/store/entity";
import type { Category } from "@repo/core/domain/store/valueObject";
import { getTableColumns } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { stores as storesTable } from "../schema";
import {
  AWAITING_REVIEW,
  addStore,
  at,
  bounds,
  CLOSED,
  draftStore,
  ERROR,
  failure,
  I1,
  imageKey,
  instagram,
  LISTED,
  linkKey,
  mergedStore,
  ownership,
  place,
  placeRef,
  point,
  publishedStore,
  race,
  repositories,
  storeId,
  storeName,
  unitsOfWork,
  unwrap,
  WITHDRAWN,
  website,
} from "./fixtures";

const { stores } = repositories;
const uow = unitsOfWork.store;

const [id1, id2, id3] = [storeId(1), storeId(2), storeId(3)];
const [a, b] = [instagram("a"), instagram("b")];

const R1 = placeRef("R1");

const saved = <T extends Store>(store: T, version: number) => ({
  ok: true,
  value: { ...store, version },
});

const add = addStore;

const ownedBy = (handle: string, name = "Luna", n = 1) =>
  publishedStore(
    n,
    name,
    { links: [instagram(handle)] },
    {
      status: { kind: "listed", review: "settled" },
      ownership: ownership(handle),
    },
  );

const Bd = bounds(35.0, 139.0, 36.0, 140.0);
const C0 = point(35.5, 139.5);

const listedAt = (
  n: number,
  lat: number,
  lng: number,
  category: Category = "other",
) => publishedStore(n, "Luna", { place: place(lat, lng), category });

const numbers = (found: readonly { id: StoreId }[]) =>
  found.map(({ id }) => Number(id.slice(-12)));

const listed = async (
  ...args: Parameters<typeof stores.listListedInBounds>
) => {
  const { stores: found, hasMore } = await stores.listListedInBounds(...args);
  return { stores: numbers(found), hasMore };
};

/** Adds `count` stores, each farther from `C0` than the one before. */
const addAwayFromCenter = async (count: number) => {
  // A save takes several statements, so the rows are copied instead.
  await add(listedAt(1, 35.5, 139.5));
  await env.DB.prepare(
    `INSERT INTO stores (${COLUMNS}) SELECT ${COPIED_COLUMNS} FROM stores, (
       WITH RECURSIVE numbers(n) AS (SELECT 2 UNION ALL SELECT n + 1 FROM numbers WHERE n < ?)
       SELECT n FROM numbers
     )`,
  )
    .bind(count)
    .run();
};

// The table has them in another order.
const COLUMNS = Object.values(getTableColumns(storesTable))
  .map(({ name }) => name)
  .join(", ");
const COPIED_COLUMNS = Object.entries(getTableColumns(storesTable))
  .map(([property, { name }]) => {
    if (property === "id") return "printf('00000000-0000-4000-8000-%012d', n)";
    if (property === "lng") return "lng + n * 0.0005";
    return name;
  })
  .join(", ");

describe("StoreRepository", () => {
  it("TC-ports-storeRepository-01 adds a store with version 1", async () => {
    const A = draftStore(1, undefined, { links: [a], version: 7 });
    expect(await stores.save(A, null)).toEqual(saved(A, 1));
    expect(await stores.findById(id1)).toEqual({ ...A, version: 1 });
  });

  it("TC-ports-storeRepository-02 replaces a store and raises the version", async () => {
    await add(draftStore(1));
    const listed = publishedStore(1, "Luna", {}, AWAITING_REVIEW);
    expect(await stores.save(listed, 1)).toEqual(saved(listed, 2));
    expect(await stores.findById(id1)).toEqual({ ...listed, version: 2 });
  });

  it("TC-ports-storeRepository-03 raises the version of an unchanged store", async () => {
    const A = await add(publishedStore(1));
    expect(await stores.save(A, 1)).toEqual(saved(A, 2));
    expect((await stores.findById(id1))?.version).toBe(2);
  });

  it("TC-ports-storeRepository-04 refuses an old version", async () => {
    const A = await add(publishedStore(1, "Luna"));
    unwrap(await stores.save(A, 1));
    expect(await stores.save({ ...A, name: storeName("Sol") }, 1)).toEqual(
      failure("VersionConflict"),
    );
    expect(await stores.findById(id1)).toEqual({ ...A, version: 2 });
  });

  it("TC-ports-storeRepository-05 refuses an id that is taken", async () => {
    const A = await add(publishedStore(1, "Luna", { links: [a] }));
    const B = publishedStore(1, "Luna", { links: [b] });
    expect(await stores.save(B, null)).toEqual(failure("DuplicateId"));
    expect(await stores.findById(id1)).toEqual(A);
    expect(await stores.findByLinkKey(b.key)).toBeNull();
  });

  it("TC-ports-storeRepository-06 refuses a new store with a taken link", async () => {
    await add(publishedStore(1, "Luna", { links: [a] }));
    const site = website("b.example");
    const B = publishedStore(2, "Luna", { links: [site, a] });
    expect(await stores.save(B, null)).toEqual(
      failure("LinkConflict", { storeId: id1 }),
    );
    expect(await stores.findById(id2)).toBeNull();
    expect(await stores.findByLinkKey(site.key)).toBeNull();
  });

  it("TC-ports-storeRepository-07 refuses to add a taken link", async () => {
    const A = await add(publishedStore(1, "Luna", { links: [a] }));
    const B = await add(publishedStore(2, "Luna", { links: [b] }));
    expect(await stores.save({ ...B, links: [b, a] }, 1)).toEqual(
      failure("LinkConflict", { storeId: id1 }),
    );
    expect(await stores.findById(id2)).toEqual(B);
    expect(await stores.findByLinkKey(a.key)).toEqual(A);
  });

  it("TC-ports-storeRepository-08 lets a store keep its own links", async () => {
    const A = await add(
      publishedStore(1, "Luna", { links: [a, website("a.example")] }),
    );
    const changed = { ...A, category: "cafe" as const };
    expect(await stores.save(changed, 1)).toEqual(saved(changed, 2));
  });

  it("TC-ports-storeRepository-09 frees the links of a merged store", async () => {
    await add(publishedStore(1, "Luna", { links: [a] }));
    const B = await add(publishedStore(2, "Luna", { links: [b] }));
    const merged = mergedStore(1, 2);
    expect(await stores.save(merged, 1)).toEqual(saved(merged, 2));
    const both = { ...B, links: [b, a] as const };
    expect(await stores.save(both, 1)).toEqual(saved(both, 2));
    expect(await stores.findByLinkKey(a.key)).toEqual({ ...both, version: 2 });
  });

  it("TC-ports-storeRepository-15 lets one of two saves with one version win", async () => {
    const A = await add(publishedStore(1));
    const names = ["X", "Y"].map(storeName);
    const { winner, loser, results } = await race(
      ...(names.map((name) => stores.save({ ...A, name }, 1)) as [
        ReturnType<typeof stores.save>,
        ReturnType<typeof stores.save>,
      ]),
    );
    expect(results[loser]).toEqual(failure("VersionConflict"));
    expect(await stores.findById(id1)).toMatchObject({
      name: names[winner],
      version: 2,
    });
  });

  it("TC-ports-storeRepository-16 lets one of two new stores take a link", async () => {
    const both = [1, 2].map((n) => publishedStore(n, "Luna", { links: [a] }));
    const [A, B] = both as [Store, Store];
    const { winner, loser, results } = await race(
      stores.save(A, null),
      stores.save(B, null),
    );
    expect(results[loser]).toEqual(
      failure("LinkConflict", { storeId: both[winner]?.id }),
    );
    expect(await stores.findByLinkKey(a.key)).toEqual(both[winner]);
    expect(await stores.findById(storeId(loser + 1))).toBeNull();
  });

  it("TC-ports-storeRepository-18 lets one of two new stores take an id", async () => {
    const A = publishedStore(1, "Luna", { links: [a] });
    const B = publishedStore(1, "Luna", { links: [b] });
    const { winner, loser, results } = await race(
      stores.save(A, null),
      stores.save(B, null),
    );
    expect(results[loser]).toEqual(failure("DuplicateId"));
    expect(await stores.findById(id1)).toEqual([A, B][winner]);
  });

  it("TC-ports-storeRepository-19 finds no store by an unknown id", async () => {
    expect(await stores.findById(id1)).toBeNull();
  });

  it("TC-ports-storeRepository-20 finds a merged store by id", async () => {
    await add(publishedStore(1));
    await add(publishedStore(2));
    unwrap(await stores.save(mergedStore(1, 2), 1));
    expect(await stores.findById(id1)).toEqual({
      kind: "merged",
      id: id1,
      mergedInto: id2,
      version: 2,
    });
  });

  it("TC-ports-storeRepository-21 finds a store by any of its links", async () => {
    const site = website("a.example");
    const A = await add(
      draftStore(1, { kind: "awaitingAddress" }, { links: [a, site] }),
    );
    expect(await stores.findByLinkKey(site.key)).toEqual(A);
  });

  it("TC-ports-storeRepository-22 finds a withdrawn store by link", async () => {
    const A = await add(
      publishedStore(
        1,
        "Luna",
        { links: [a] },
        {
          status: { kind: "withdrawn", wasClosed: false },
          ownership: ownership("a", { provider: "instagram", accountId: "9" }),
        },
      ),
    );
    expect(await stores.findByLinkKey(a.key)).toEqual(A);
  });

  it("TC-ports-storeRepository-23 finds no store by an unknown link", async () => {
    await add(publishedStore(1, "Luna", { links: [a] }));
    expect(await stores.findByLinkKey(b.key)).toBeNull();
  });

  it("TC-ports-storeRepository-27 finds stores in the order of the ids", async () => {
    const [A, B] = [publishedStore(1), publishedStore(2)];
    for (const store of [A, B, publishedStore(3)]) await addStore(store);
    const C = { ...mergedStore(3, 1), version: 2 };
    unwrap(await stores.save(C, 1));
    expect(await stores.findManyByIds([id3, storeId(9), id1, id2])).toEqual([
      C,
      A,
      B,
    ]);
  });

  it("TC-ports-storeRepository-28 finds nothing for no ids", async () => {
    await addStore(publishedStore(1));
    expect(await stores.findManyByIds([])).toEqual([]);
  });

  it("TC-ports-storeRepository-29 finds nothing for unknown ids", async () => {
    await addStore(publishedStore(1));
    expect(await stores.findManyByIds([storeId(8), storeId(9)])).toEqual([]);
  });

  it("TC-ports-storeRepository-30 finds a store by its place", async () => {
    const A = await add(publishedStore(1, "Luna", { placeRef: R1 }));
    expect(await stores.findByPlaceRef(R1)).toEqual(A);
  });

  it("TC-ports-storeRepository-31 finds a rejected store by its place", async () => {
    const A = await add(
      draftStore(1, { kind: "rejected", place: null }, { placeRef: R1 }),
    );
    expect(await stores.findByPlaceRef(R1)).toEqual(A);
  });

  it("TC-ports-storeRepository-32 finds no store for another place", async () => {
    await add(publishedStore(1, "Luna", { placeRef: R1 }));
    expect(await stores.findByPlaceRef(placeRef("R2"))).toBeNull();
  });

  it("TC-ports-storeRepository-33 finds no merged store by its place", async () => {
    await add(publishedStore(1, "Luna", { placeRef: R1 }));
    await add(publishedStore(2));
    unwrap(await stores.save(mergedStore(1, 2), 1));
    expect(await stores.findByPlaceRef(R1)).toBeNull();
  });

  it("TC-ports-storeRepository-93 finds the oldest store of a place", async () => {
    for (const [n, time] of [
      [1, "10:00"],
      [3, "09:00"],
      [2, "09:00"],
    ] as const) {
      await add(
        publishedStore(n, "Luna", { placeRef: R1, createdAt: at(time) }),
      );
    }
    expect((await stores.findByPlaceRef(R1))?.id).toBe(id2);
  });

  it("finds more stores than a statement has parameters", async () => {
    await addStore(publishedStore(1));
    const ids = Array.from({ length: 300 }, (_, i) => storeId(i + 1));
    expect(await stores.findManyByIds(ids)).toEqual([publishedStore(1)]);
  });

  it("TC-ports-storeRepository-36 lists only listed stores", async () => {
    await add(
      publishedStore(1, "A", { place: place(35.5, 139.6) }, AWAITING_REVIEW),
    );
    await add(listedAt(2, 35.5, 139.7));
    await add(publishedStore(3, "C", { place: place(35.5, 139.5) }, CLOSED));
    await add(publishedStore(4, "D", { place: place(35.5, 139.5) }, WITHDRAWN));
    const inside = place(35.5, 139.5);
    await add(draftStore(5, { kind: "awaitingConfirmation", place: inside }));
    await add(draftStore(6, { kind: "rejected", place: inside }));
    const merged = await add(listedAt(7, 35.5, 139.5));
    unwrap(await stores.save({ ...mergedStore(7, 1), id: merged.id }, 1));
    expect(await listed(Bd, C0, null, 500)).toEqual({
      stores: [1, 2],
      hasMore: false,
    });
  });

  it("TC-ports-storeRepository-37 leaves out a store outside of the bounds", async () => {
    await add(listedAt(1, 35.5, 139.6));
    await add(listedAt(2, 36.5, 139.5));
    expect(await listed(Bd, C0, null, 500)).toEqual({
      stores: [1],
      hasMore: false,
    });
  });

  it.each([
    ["south", 34.99, 139.5],
    ["north", 36.01, 139.5],
    ["west", 35.5, 138.99],
    ["east", 35.5, 140.01],
  ])("leaves out a store just %s of the bounds", async (_, lat, lng) => {
    await add(listedAt(1, lat, lng));
    expect(await listed(Bd, C0, null, 500)).toEqual({
      stores: [],
      hasMore: false,
    });
  });

  const addOneOfEachCategory = async () => {
    await add(listedAt(1, 35.5, 139.6, "cafe"));
    await add(listedAt(2, 35.5, 139.7, "bar"));
    await add(listedAt(3, 35.5, 139.8, "food"));
  };

  it("TC-ports-storeRepository-38 lists only the given categories", async () => {
    await addOneOfEachCategory();
    expect(await listed(Bd, C0, ["cafe", "bar"], 500)).toEqual({
      stores: [1, 2],
      hasMore: false,
    });
  });

  it("TC-ports-storeRepository-39 lists every category for null", async () => {
    await addOneOfEachCategory();
    expect(await listed(Bd, C0, null, 500)).toEqual({
      stores: [1, 2, 3],
      hasMore: false,
    });
  });

  it("TC-ports-storeRepository-40 lists nothing for no category", async () => {
    await addOneOfEachCategory();
    expect(await listed(Bd, C0, [], 500)).toEqual({
      stores: [],
      hasMore: false,
    });
  });

  it("does not count the stores of other categories as more", async () => {
    await addOneOfEachCategory();
    expect(await listed(Bd, C0, ["cafe", "bar"], 2)).toEqual({
      stores: [1, 2],
      hasMore: false,
    });
  });

  it("TC-ports-storeRepository-41 lists the nearest first", async () => {
    await add(listedAt(1, 35.5, 139.9));
    await add(listedAt(2, 35.5, 139.6));
    await add(listedAt(3, 35.5, 139.7));
    expect(await listed(Bd, C0, null, 500)).toEqual({
      stores: [2, 3, 1],
      hasMore: false,
    });
  });

  it("TC-ports-storeRepository-42 orders equal distances by id", async () => {
    await add(listedAt(2, 35.5, 139.6));
    await add(listedAt(1, 35.5, 139.6));
    expect(await listed(Bd, C0, null, 500)).toEqual({
      stores: [1, 2],
      hasMore: false,
    });
  });

  it("orders equal distances on opposite sides by id", async () => {
    // The computed distances differ by a few nanometers.
    const center = point(35.5, 139.7);
    await add(listedAt(2, 35.5, 139.699));
    await add(listedAt(1, 35.5, 139.701));
    expect((await listed(Bd, center, null, 500)).stores).toEqual([1, 2]);
  });

  it("TC-ports-storeRepository-43 crosses the 180th meridian", async () => {
    await add(listedAt(1, 5, 179.5));
    await add(listedAt(2, 5, -179.8));
    await add(listedAt(3, 5, 0));
    expect(
      await listed(bounds(0, 179, 10, -179), point(5, 179.9), null, 500),
    ).toEqual({ stores: [2, 1], hasMore: false });
  });

  it("TC-ports-storeRepository-44 lists nothing where no store is listed", async () => {
    await add(listedAt(1, 36.5, 139.5));
    expect(await listed(Bd, C0, null, 500)).toEqual({
      stores: [],
      hasMore: false,
    });
  });

  it("TC-ports-storeRepository-45 lists a single store", async () => {
    const A = await add(listedAt(1, 35.5, 139.6));
    expect(await stores.listListedInBounds(Bd, C0, null, 500)).toEqual({
      stores: [A],
      hasMore: false,
    });
  });

  it("TC-ports-storeRepository-46 has no more at exactly the limit", async () => {
    await addAwayFromCenter(500);
    expect(await listed(Bd, C0, null, 500)).toEqual({
      stores: Array.from({ length: 500 }, (_, i) => i + 1),
      hasMore: false,
    });
  });

  it("TC-ports-storeRepository-47 leaves out the farthest store over the limit", async () => {
    await addAwayFromCenter(501);
    expect(await listed(Bd, C0, null, 500)).toEqual({
      stores: Array.from({ length: 500 }, (_, i) => i + 1),
      hasMore: true,
    });
  });

  it("TC-ports-storeRepository-90 includes the edges of the bounds", async () => {
    await add(listedAt(1, 35.0, 139.5));
    await add(listedAt(2, 35.5, 140.0));
    const found = await listed(Bd, C0, null, 500);
    expect([...found.stores].sort()).toEqual([1, 2]);
    expect(found.hasMore).toBe(false);
  });

  it("includes the north and west edges of the bounds", async () => {
    await add(listedAt(1, 36.0, 139.5));
    await add(listedAt(2, 35.5, 139.0));
    const found = await listed(Bd, C0, null, 500);
    expect([...found.stores].sort()).toEqual([1, 2]);
  });

  it("TC-ports-storeRepository-91 orders by the distance on the sphere", async () => {
    await add(listedAt(1, 60.6, 10.0));
    await add(listedAt(2, 60.0, 10.9));
    expect(
      await listed(bounds(59, 9, 61, 12), point(60, 10), null, 500),
    ).toEqual({ stores: [2, 1], hasMore: false });
  });

  it("TC-ports-storeRepository-92 refuses a limit over 500", async () => {
    await add(listedAt(1, 35.5, 139.6));
    await expect(stores.listListedInBounds(Bd, C0, null, 501)).rejects.toThrow(
      "The limit must be 1 to 500",
    );
  });

  it.each([0, -1, 1.5])("refuses a limit of %s", async (limit) => {
    await expect(
      stores.listListedInBounds(Bd, C0, null, limit),
    ).rejects.toThrow("The limit must be 1 to 500");
  });

  it("TC-ports-storeRepository-81 rolls a save back", async () => {
    const A = await add(publishedStore(1, "Luna"));
    const run = uow.run(async (tx) => {
      unwrap(await tx.stores.save({ ...A, name: storeName("Sol") }, 1));
      throw ERROR;
    });
    await expect(run).rejects.toBe(ERROR);
    expect(await stores.findById(id1)).toEqual(A);
  });

  it("TC-ports-storeRepository-82 reads its own save by id and by link", async () => {
    const A = publishedStore(1, "Luna", { links: [a] });
    const found = await uow.run(async (tx) => {
      unwrap(await tx.stores.save(A, null));
      return [
        await tx.stores.findById(id1),
        await tx.stores.findByLinkKey(a.key),
      ];
    });
    expect(found).toEqual([A, A]);
  });

  it("TC-ports-storeRepository-83 hides a save from outside until it commits", async () => {
    const A = publishedStore(1, "Luna", { links: [a] });
    const found = await uow.run(async (tx) => {
      unwrap(await tx.stores.save(A, null));
      return [await stores.findById(id1), await stores.findByLinkKey(a.key)];
    });
    expect(found).toEqual([null, null]);
    expect(await stores.findById(id1)).toEqual(A);
  });

  const addThenConflict = (onConflict: () => void) =>
    uow.run(async (tx) => {
      const B = publishedStore(2, "Luna", { links: [b] });
      unwrap(await tx.stores.save(B, null));
      const C = publishedStore(3, "Luna", { links: [a] });
      expect(await tx.stores.save(C, null)).toEqual(
        failure("LinkConflict", { storeId: id1 }),
      );
      onConflict();
      return B;
    });

  it("TC-ports-storeRepository-84 commits despite a link conflict that is only returned", async () => {
    await add(publishedStore(1, "Luna", { links: [a] }));
    const B = await addThenConflict(() => {});
    expect(await stores.findById(id2)).toEqual(B);
    expect(await stores.findById(id3)).toBeNull();
  });

  it("TC-ports-storeRepository-85 rolls back when work throws on a link conflict", async () => {
    await add(publishedStore(1, "Luna", { links: [a] }));
    const run = addThenConflict(() => {
      throw ERROR;
    });
    await expect(run).rejects.toBe(ERROR);
    expect(await stores.findById(id2)).toBeNull();
    expect(await stores.findById(id3)).toBeNull();
  });

  it("TC-ports-storeRepository-87 refuses to replace a store that does not exist", async () => {
    expect(await stores.save(draftStore(1), 3)).toEqual(failure("NotFound"));
    expect(await stores.findById(id1)).toBeNull();
  });

  it("TC-ports-storeRepository-100 refuses a second store for an owner", async () => {
    await add(
      publishedStore(
        1,
        "Luna",
        { links: [instagram("owner1")] },
        { status: { kind: "closed" }, ownership: ownership("owner1") },
      ),
    );
    expect(await stores.save(ownedBy("owner1b", "Luna", 2), null)).toEqual(
      failure("OwnerConflict", { storeId: id1 }),
    );
    expect(await stores.findById(id2)).toBeNull();
  });

  it("TC-ports-storeRepository-103 lets a store keep its own owner", async () => {
    await add(ownedBy("owner1"));
    const changed = ownedBy("owner1", "Sol");
    expect(await stores.save(changed, 1)).toEqual(saved(changed, 2));
  });

  it("TC-ports-storeRepository-104 reports a taken link before a taken owner", async () => {
    await add(ownedBy("owner1"));
    expect(await stores.save(ownedBy("owner1", "Luna", 2), null)).toEqual(
      failure("LinkConflict", { storeId: id1 }),
    );
    expect(await stores.findById(id2)).toBeNull();
  });
});

const named = (n: number, name: string, publication = LISTED) =>
  add(publishedStore(n, name, {}, publication));

const search = async (query: string, near: GeoPoint | null = null) =>
  numbers(await stores.searchListedByName(query, near, 20));

const addNumbered = async (count: number) => {
  for (let n = 1; n <= count; n++) {
    // Saved in the opposite order of the names.
    const number = count + 1 - n;
    await named(number, `Luna ${String(number).padStart(2, "0")}`);
  }
};
const oneTo = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

describe("StoreRepository.searchListedByName", () => {
  it("TC-ports-storeRepository-48 finds only listed stores", async () => {
    await named(1, "Luna Cafe", AWAITING_REVIEW);
    await named(2, "Luna Bar");
    await named(3, "Luna Closed", CLOSED);
    await named(4, "Luna Gone", WITHDRAWN);
    await add(draftStore(5, undefined, { name: storeName("Luna Draft") }));
    await named(6, "Sol");
    expect((await search("Luna")).sort()).toEqual([1, 2]);
  });

  const findsByName = async (name: string, query: string) => {
    await named(1, name);
    expect(await search(query)).toEqual([1]);
  };
  it("TC-ports-storeRepository-49 finds the query inside a name", () =>
    findsByName("Cafe Luna", "Luna"));
  it("TC-ports-storeRepository-50 finds any letter case", () =>
    findsByName("LUNA", "luna"));
  it("TC-ports-storeRepository-51 finds any width", () =>
    findsByName("ＬＵＮＡ", "LUNA"));
  it("TC-ports-storeRepository-52 finds half-width kana", () =>
    findsByName("ｶﾌｪ ﾙﾅ", "カフェ"));
  it("TC-ports-storeRepository-53 finds hiragana for katakana", () =>
    findsByName("カフェ ルナ", "かふぇ"));

  it("TC-ports-storeRepository-54 puts the names that start with the query first", async () => {
    await named(1, "Luna Cafe");
    await named(2, "Cafe Luna");
    await named(3, "Luna Bar");
    expect(await search("Luna")).toEqual([3, 1, 2]);
  });

  it("TC-ports-storeRepository-55 finds nothing for another name", async () => {
    await named(1, "Sol");
    expect(await search("Luna")).toEqual([]);
  });

  it("TC-ports-storeRepository-56 finds a single store", async () => {
    const luna = await named(1, "Luna");
    await named(2, "Sol");
    expect(await stores.searchListedByName("Luna", null, 20)).toEqual([luna]);
  });

  it("TC-ports-storeRepository-57 finds as many as the limit", async () => {
    await addNumbered(20);
    expect(await search("Luna")).toEqual(oneTo(20));
  });

  it("TC-ports-storeRepository-58 leaves out what is over the limit", async () => {
    await addNumbered(21);
    expect(await search("Luna")).toEqual(oneTo(20));
  });

  it("TC-ports-storeRepository-80 leaves out a store as soon as it is closed", async () => {
    const luna = await add(listedAt(1, 35.5, 139.5));
    unwrap(await stores.save({ ...luna, ...CLOSED }, 1));
    expect((await listed(Bd, C0, null, 500)).stores).toEqual([]);
    expect(await search("Luna")).toEqual([]);
  });

  it("TC-ports-storeRepository-88 orders by name, then by id", async () => {
    await named(4, "Luna");
    await named(3, "Luna");
    await named(1, "Cafe Luna");
    await named(2, "Bar Luna");
    expect(await search("Luna")).toEqual([3, 4, 2, 1]);
  });

  it("TC-ports-storeRepository-94 refuses a limit over 20", async () => {
    await named(1, "Luna");
    await expect(stores.searchListedByName("Luna", null, 21)).rejects.toThrow(
      "limit",
    );
  });

  const placed = (n: number, name: string, lat: number, address?: string) =>
    add(publishedStore(n, name, { place: place(lat, 139, address) }));

  it("TC-ports-storeRepository-110 puts the near ones first among equal fits", async () => {
    await placed(1, "Luna A", 36);
    await placed(2, "Cafe Luna", 35);
    await placed(3, "Luna B", 35.1);
    await placed(4, "Luna", 37);
    await placed(5, "Bar Luna", 35.2);
    expect(await search("Luna", point(35, 139))).toEqual([4, 3, 1, 2, 5]);
  });

  it("TC-ports-storeRepository-111 orders by name, then by id, at the same distance", async () => {
    await placed(3, "Luna A", 35);
    await placed(1, "Luna B", 35);
    await placed(2, "Luna A", 35);
    expect(await search("Luna", point(35.5, 139))).toEqual([2, 3, 1]);
  });

  it("TC-ports-storeRepository-112 finds what every part of the query fits, by the name or the address", async () => {
    await placed(1, "カフェ ルナ", 35, "東京都台東区谷中1-2");
    await placed(2, "カフェ ルナ", 35, "群馬県高崎市本町1");
    await placed(3, "本町珈琲", 35, "群馬県高崎市本町1");
    expect(await search("高崎 ルナ")).toEqual([2]);
    expect(await search("ルナ　カフェ")).toEqual([1, 2]);
    expect(await search("カフェ ルナ 大阪")).toEqual([]);
  });

  it.each([
    ["東京都渋谷区千駄ヶ谷1-2-3", "千駄ヶ谷"],
    ["山梨県南アルプス市飯野1", "南アルプス市"],
    ["東京都港区芝１－２ Ａビル", "芝1-2 aビル"],
  ])("TC-ports-storeRepository-114 finds the address %j by %j, however it is written", async (address, part) => {
    await placed(1, "カフェ ルナ", 35, address);
    expect(await search(`${part} カフェ`)).toEqual([1]);
  });

  it("TC-ports-storeRepository-113 does not find a store by its address alone", async () => {
    await placed(1, "Luna", 35, "群馬県高崎市本町1");
    expect(await search("高崎")).toEqual([]);
    expect(await search("高崎 本町")).toEqual([]);
  });

  it("TC-ports-storeRepository-115 does not take a part of a name in an address for a place", async () => {
    await placed(1, "Cafe Luna", 35, "東京都台東区谷中1-2");
    await placed(2, "Bar Luna", 35, "520-0001 滋賀県大津市 中央1");
    await placed(3, "Luna", 35, "東京都 渋谷区神南1");
    expect(await search("京都 Luna")).toEqual([]);
    expect(await search("津市 Luna")).toEqual([]);
    expect(await search("東京 Luna")).toEqual([1, 3]);
    expect(await search("台東区谷中 Luna")).toEqual([1]);
    expect(await search("中1 Luna")).toEqual([1]);
    expect(await search("大津市 Luna")).toEqual([2]);
    expect(await search("渋谷 Luna")).toEqual([3]);
    expect(await search("渋谷区神南 Luna")).toEqual([3]);
    expect(await search("520-0001 Luna")).toEqual([2]);
    expect(await search("1滋賀県大津市 Luna")).toEqual([2]);
  });

  it.each([
    "〒520−0001 大阪府 大阪市東住吉区駒川1-1",
    "〒 520 - 0001 大阪府 大阪市 東住吉区駒川1-1",
    "520ー0001 大阪府大阪市東住吉区駒川1-1",
    "〒520―0001、大阪府大阪市東住吉区駒川1-1",
    "〒 大阪府大阪市東住吉区駒川1-1",
  ])("TC-ports-storeRepository-116 tells the parts of %j apart", async (address) => {
    await placed(1, "Luna", 35, address);
    expect(await search("大阪 Luna")).toEqual([1]);
    expect(await search("東住吉区 Luna")).toEqual([1]);
    expect(await search("住吉区 Luna")).toEqual([]);
    expect(await search("区駒川 Luna")).toEqual([]);
    expect(
      await search("Luna 大阪府 大阪市 東住吉区 大阪市 東住吉区駒川1-1"),
    ).toEqual([1]);
    expect(await search("Luna 大阪府 大阪市 東住吉区 駒川1-1 大阪市")).toEqual(
      [],
    );
  });

  it("TC-ports-storeRepository-117 takes the two ke for one in a name and in an address", async () => {
    await placed(1, "市ヶ谷珈琲", 35, "東京都千代田区九段南4-1");
    await placed(2, "市ケ谷珈琲", 35, "千葉県鎌ケ谷市中央1");
    await placed(3, "喫茶 市ヶ谷珈琲", 35, "千葉県鎌ヶ谷市中央1");
    expect(await search("市ケ谷珈琲")).toEqual([2, 1, 3]);
    expect(await search("市ヶ谷珈琲")).toEqual([2, 1, 3]);
    expect(await search("鎌ヶ谷市 珈琲")).toEqual([3, 2]);
    expect(await search("鎌ケ谷 珈琲")).toEqual([3, 2]);
  });

  it.each([
    "東京都東京都千代田区外神田3-14-5",
    "東京都千代田区〒東京都千代田区外神田3-14-5",
    "東京都千代田区〒101-0021 東京都千代田区外神田3-14-5",
    "東京都千代田区東芝ビル 東京都千代田区外神田3-14-5",
    "東京都\u200e千代田区外神田3-14-5",
  ])("TC-ports-storeRepository-118 tells the parts of %j apart", async (address) => {
    await placed(1, "Luna", 35, address);
    expect(await search("京都 Luna")).toEqual([]);
    expect(await search("代田区 Luna")).toEqual([]);
    expect(await search("東京 Luna")).toEqual([1]);
    expect(await search("千代田区 Luna")).toEqual([1]);
    expect(await search("千代田区外神田3-14-5 Luna")).toEqual([1]);
  });

  it("TC-ports-storeRepository-120 finds what only one of two addresses in a row holds", async () => {
    await placed(
      1,
      "Luna",
      35,
      "東京都千代田区〒101-0021 東京都千代田区外神田3",
    );
    await placed(
      2,
      "Luna",
      35,
      "東京都千代田区外神田3-14-5 (東京都千代田区外神田)",
    );
    expect(await search("101-0021 Luna")).toEqual([1]);
    expect(await search("外神田3-14-5 Luna")).toEqual([2]);
  });

  it("finds a store behind more of its name than the limit", async () => {
    await addNumbered(20);
    await placed(21, "Luna 21", 35, "群馬県高崎市本町1");
    expect(await search("Luna 高崎")).toEqual([21]);
  });

  it("leaves out what is over the limit for a query of two parts", async () => {
    await addNumbered(21);
    expect(await search("Luna 東京")).toEqual(oneTo(20));
  });

  it("finds a store behind more closed ones than the limit", async () => {
    for (let n = 1; n <= 20; n++) await named(n, "Luna", CLOSED);
    await named(21, "Luna 21");
    expect(await search("Luna")).toEqual([21]);
  });

  it("finds a store by its new name only", async () => {
    const luna = await named(1, "Luna");
    unwrap(await stores.save({ ...luna, name: storeName("Sol") }, 1));
    expect(await search("Luna")).toEqual([]);
    expect(await search("Sol")).toEqual([1]);
  });

  it.each(["%", "_", "'", "\\"])("takes %s literally", async (query) => {
    await named(1, "Luna");
    await named(2, `a${query}b`);
    expect(await search(query)).toEqual([2]);
  });
});

describe("StoreRepository beyond the test cases", () => {
  const profile = { iconKey: imageKey("icon"), bio: "路地裏の\n喫茶店" };
  const everything = {
    links: [a, website("a.example")],
    category: "cafe",
    profile,
    placeRef: placeRef("R1"),
    favored: true,
    place: place(35, -180),
  };

  it.each<[string, Store]>([
    ["awaiting confirmation", draftStore(1)],
    [
      "awaiting an address",
      draftStore(1, { kind: "awaitingAddress" }, { name: null }),
    ],
    [
      "rejected with a place",
      draftStore(1, { kind: "rejected", place: place() }),
    ],
    [
      "rejected without a place",
      draftStore(1, { kind: "rejected", place: null }),
    ],
    ["awaiting review", publishedStore(1, "Luna", everything, AWAITING_REVIEW)],
    ["listed without an owner", publishedStore(1, "Luna", everything, LISTED)],
    [
      "listed with an owner and a photo",
      publishedStore(1, "Luna", everything, {
        status: { kind: "listed", review: "settled" },
        ownership: ownership("a", I1, imageKey("photo")),
      }),
    ],
    [
      "closed with only an icon",
      publishedStore(
        1,
        "Luna",
        { profile: { iconKey: profile.iconKey, bio: null } },
        { status: { kind: "closed" }, ownership: null },
      ),
    ],
    [
      "withdrawn after closing with only a bio",
      publishedStore(
        1,
        "Luna",
        { profile: { iconKey: null, bio: "bio" } },
        {
          status: { kind: "withdrawn", wasClosed: true },
          ownership: ownership("store1"),
        },
      ),
    ],
    [
      "withdrawn while listed",
      publishedStore(
        1,
        "Luna",
        {},
        {
          status: { kind: "withdrawn", wasClosed: false },
          ownership: null,
        },
      ),
    ],
    ["merged", mergedStore(1, 2)],
  ])("reads back a store that is %s", async (_, store) => {
    await add(store);
    expect(await stores.findById(id1)).toEqual(store);
  });

  it("removes the links a store no longer has", async () => {
    const A = await add(publishedStore(1, "Luna", { links: [a, b] }));
    unwrap(await stores.save({ ...A, links: [b] }, 1));
    expect(await stores.findByLinkKey(a.key)).toBeNull();
    expect((await stores.findByLinkKey(b.key))?.id).toBe(id1);
  });

  it("names the holder of the first conflicting link", async () => {
    await add(publishedStore(1, "Luna", { links: [a] }));
    await add(publishedStore(2, "Luna", { links: [b] }));
    const C = publishedStore(3, "Luna", { links: [instagram("c"), b, a] });
    expect(await stores.save(C, null)).toEqual(
      failure("LinkConflict", { storeId: id2 }),
    );
  });

  it("hands a link and an owner over inside one scope", async () => {
    const A = await add(ownedBy("owner1"));
    const B = await add(publishedStore(2, "Sol", { links: [b] }));
    await uow.run(async (tx) => {
      unwrap(await tx.stores.save({ ...A, links: [a], ...LISTED }, 1));
      const heir = { ...B, links: [b, ...A.links] as const };
      unwrap(
        await tx.stores.save(
          {
            ...heir,
            status: { kind: "listed", review: "settled" },
            ownership: ownership("owner1"),
          },
          1,
        ),
      );
    });
    expect((await stores.findByLinkKey(linkKey("instagram:owner1")))?.id).toBe(
      id2,
    );
    expect(await stores.findById(id2)).toMatchObject({
      ownership: ownership("owner1"),
    });
  });
});
