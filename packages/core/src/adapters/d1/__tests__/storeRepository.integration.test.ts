import type { Store } from "@repo/core/domain/store/entity";
import { describe, expect, it } from "vitest";
import {
  AWAITING_REVIEW,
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
  publishedStore,
  race,
  repositories,
  storeId,
  storeName,
  unitsOfWork,
  unwrap,
  website,
} from "./fixtures";

const { stores } = repositories;
const uow = unitsOfWork.store;

const [id1, id2, id3] = [storeId(1), storeId(2), storeId(3)];
const [a, b] = [instagram("a"), instagram("b")];

const saved = <T extends Store>(store: T, version: number) => ({
  ok: true,
  value: { ...store, version },
});

const add = async <T extends Store>(store: T): Promise<T> => {
  unwrap(await stores.save(store, null));
  return store;
};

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
