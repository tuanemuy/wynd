import type { AccountTx } from "@repo/core/domain/account/transaction";
import type { Save } from "@repo/core/domain/bookmark/entity";
import type { BookmarkTx } from "@repo/core/domain/bookmark/transaction";
import type { ReportTx } from "@repo/core/domain/report/transaction";
import {
  isConflict,
  isNestedUnitOfWork,
} from "@repo/core/domain/shared/ports/unitOfWork";
import type { PublishedStore, Store } from "@repo/core/domain/store/entity";
import type { StoreTx } from "@repo/core/domain/store/transaction";
import type { SurveyTx } from "@repo/core/domain/survey/transaction";
import { beforeEach, describe, expect, it } from "vitest";
import {
  at,
  ERROR,
  failure,
  guest,
  instagram,
  linkKey,
  loginLink,
  member,
  memo,
  OK,
  publishedStore,
  report,
  reportId,
  repositories,
  save,
  seedUsersAndStores,
  storeId,
  storeName,
  survey,
  surveyId,
  tokenHash,
  unitsOfWork,
  unwrap,
  unwrapVoid,
  used,
  userId,
  visit,
} from "./fixtures";

const { stores, saves, users, loginLinks, surveys, reports } = repositories;

const [u1, u2, u4] = [userId(1), userId(2), userId(4)];
const [st1, st2, st3, st9] = [storeId(1), storeId(2), storeId(3), storeId(9)];

const A = save(1, 1);
const B = save(1, 2);
const C = save(1, 3);

const nameOf = (store: Store | null) =>
  store?.kind === "published" ? store.name : null;

const renamed = (store: Store | null, name: string): PublishedStore => {
  if (store?.kind !== "published") throw new Error("Expected a store");
  return { ...store, name: storeName(name) };
};

describe("UnitOfWork<BookmarkTx>", () => {
  const uow = unitsOfWork.bookmark;

  beforeEach(seedUsersAndStores);

  it("TC-ports-unitOfWork-01 returns what work returns and commits its write", async () => {
    const result = await uow.run(async (tx) => {
      await tx.saves.insert(A);
      return "done";
    });
    expect(result).toBe("done");
    expect(await saves.find(u1, st1)).toEqual(A);
  });

  it("TC-ports-unitOfWork-02 commits an insert, an update and a delete together", async () => {
    unwrapVoid(await saves.insert(B));
    unwrapVoid(await saves.insert(C));
    await uow.run(async (tx) => {
      await tx.saves.insert(A);
      await tx.saves.update({ ...B, memo: memo("また行く") });
      await tx.saves.delete(u1, st3);
    });
    expect(await saves.find(u1, st1)).toEqual(A);
    expect((await saves.find(u1, st2))?.memo).toBe("また行く");
    expect(await saves.find(u1, st3)).toBeNull();
  });

  const writeStoreAndSave = async (tx: BookmarkTx) => [
    await tx.stores.save(publishedStore(9), null),
    await tx.saves.insert(save(1, 9)),
  ];

  it("TC-ports-unitOfWork-03 commits writes of two repositories together", async () => {
    const results = await uow.run(writeStoreAndSave);
    expect(results.map((result) => result.ok)).toEqual([true, true]);
    expect(await stores.findById(st9)).toEqual(publishedStore(9));
    expect(await saves.find(u1, st9)).toEqual(save(1, 9));
  });

  it("TC-ports-unitOfWork-04 rolls inserts back and rethrows the same error", async () => {
    const run = uow.run(async (tx) => {
      await tx.saves.insert(A);
      await tx.saves.insert(B);
      throw ERROR;
    });
    await expect(run).rejects.toBe(ERROR);
    expect(await saves.find(u1, st1)).toBeNull();
    expect(await saves.find(u1, st2)).toBeNull();
  });

  it("TC-ports-unitOfWork-05 rolls an update and a delete back", async () => {
    unwrapVoid(await saves.insert(B));
    unwrapVoid(await saves.insert(C));
    const run = uow.run(async (tx) => {
      await tx.saves.update({ ...B, memo: memo("また行く") });
      await tx.saves.delete(u1, st3);
      throw ERROR;
    });
    await expect(run).rejects.toBe(ERROR);
    expect(await saves.find(u1, st2)).toEqual(B);
    expect(await saves.find(u1, st3)).toEqual(C);
  });

  it("TC-ports-unitOfWork-06 rolls writes of two repositories back", async () => {
    const run = uow.run(async (tx) => {
      await writeStoreAndSave(tx);
      throw ERROR;
    });
    await expect(run).rejects.toBe(ERROR);
    expect(await stores.findById(st9)).toBeNull();
    expect(await saves.find(u1, st9)).toBeNull();
  });

  it("TC-ports-unitOfWork-07 reads its own insert", async () => {
    const result = await uow.run(async (tx) => {
      await tx.saves.insert(A);
      return [
        await tx.saves.find(u1, st1),
        await tx.saves.listByUser(u1),
        await tx.saves.countByStore(st1),
      ];
    });
    expect(result).toEqual([A, [A], { saved: 1, visited: 0 }]);
  });

  it("TC-ports-unitOfWork-08 reads its own delete", async () => {
    unwrapVoid(await saves.insert(A));
    const result = await uow.run(async (tx) => {
      await tx.saves.delete(u1, st1);
      return tx.saves.find(u1, st1);
    });
    expect(result).toBeNull();
  });

  it("TC-ports-unitOfWork-09 hides its writes from outside until it commits", async () => {
    const result = await uow.run(async (tx) => {
      await tx.saves.insert(A);
      return [await saves.find(u1, st1), await saves.countByStore(st1)];
    });
    expect(result).toEqual([null, { saved: 0, visited: 0 }]);
    expect(await saves.find(u1, st1)).toEqual(A);
  });

  const insertB = (tx: BookmarkTx) => tx.saves.insert(B);

  it("TC-ports-unitOfWork-10 refuses to nest and rolls back when that is thrown on", async () => {
    let inner: unknown;
    const run = uow.run(async (tx) => {
      await tx.saves.insert(A);
      try {
        await uow.run(insertB);
      } catch (error) {
        inner = error;
        throw error;
      }
    });
    await expect(run).rejects.toSatisfy(isNestedUnitOfWork);
    expect(inner).toSatisfy(isNestedUnitOfWork);
    expect(await saves.find(u1, st1)).toBeNull();
    expect(await saves.find(u1, st2)).toBeNull();
  });

  it("TC-ports-unitOfWork-11 commits the outer scope when the nesting error is caught", async () => {
    const result = await uow.run(async (tx) => {
      await tx.saves.insert(A);
      await expect(uow.run(insertB)).rejects.toSatisfy(isNestedUnitOfWork);
      return "done";
    });
    expect(result).toBe("done");
    expect(await saves.find(u1, st1)).toEqual(A);
    expect(await saves.find(u1, st2)).toBeNull();
  });

  it("TC-ports-unitOfWork-12 lets two scopes run at the same time", async () => {
    const other = save(2, 1);
    const results = await Promise.all([
      uow.run((tx) => tx.saves.insert(A)),
      uow.run((tx) => tx.saves.insert(other)),
    ]);
    expect(results).toEqual([OK, OK]);
    expect(await saves.find(u1, st1)).toEqual(A);
    expect(await saves.find(u2, st1)).toEqual(other);
  });

  it("TC-ports-unitOfWork-13 commits despite an error that work only returned", async () => {
    unwrapVoid(await saves.insert(A));
    const results = await uow.run(async (tx) => [
      await tx.saves.insert({ ...A, memo: memo("別") }),
      await tx.saves.insert(B),
    ]);
    expect(results).toEqual([failure("AlreadySaved"), OK]);
    expect(await saves.find(u1, st2)).toEqual(B);
    expect(await saves.find(u1, st1)).toEqual(A);
  });

  it("TC-ports-unitOfWork-14 rolls back when work throws because of an error", async () => {
    unwrapVoid(await saves.insert(A));
    const run = uow.run(async (tx) => {
      await tx.saves.insert(B);
      const result = await tx.saves.insert(A);
      expect(result).toEqual(failure("AlreadySaved"));
      throw ERROR;
    });
    await expect(run).rejects.toBe(ERROR);
    expect(await saves.find(u1, st2)).toBeNull();
    expect(await saves.find(u1, st1)).toEqual(A);
  });

  it("TC-ports-unitOfWork-15 keeps what was written before the scope", async () => {
    unwrapVoid(await saves.insert(A));
    let found: Save | null = null;
    const run = uow.run(async (tx) => {
      found = await tx.saves.find(u1, st1);
      await tx.saves.insert(B);
      throw ERROR;
    });
    await expect(run).rejects.toBe(ERROR);
    expect(found).toEqual(A);
    expect(await saves.find(u1, st1)).toEqual(A);
    expect(await saves.find(u1, st2)).toBeNull();
  });

  it("TC-ports-unitOfWork-16 serializes scopes that count and then insert", async () => {
    const insertCounted = (user: number) =>
      uow.run(async (tx) => {
        const { saved } = await tx.saves.countByStore(st1);
        return tx.saves.insert(save(user, 1, { memo: memo(`${saved}`) }));
      });
    expect(await Promise.all([insertCounted(1), insertCounted(2)])).toEqual([
      OK,
      OK,
    ]);
    const memos = [
      (await saves.find(u1, st1))?.memo,
      (await saves.find(u2, st1))?.memo,
    ];
    expect(memos.sort()).toEqual(["0", "1"]);
  });

  it("TC-ports-unitOfWork-17 lets one of two scopes insert the same save", async () => {
    const results = await Promise.all(
      ["A", "B"].map((text) =>
        uow.run((tx) => tx.saves.insert({ ...A, memo: memo(text) })),
      ),
    );
    expect(results).toContainEqual(OK);
    expect(results).toContainEqual(failure("AlreadySaved"));
    expect((await saves.find(u1, st1))?.memo).toBe(results[0]?.ok ? "A" : "B");
  });

  it("TC-ports-unitOfWork-23 does not lose a write made outside the scope", async () => {
    unwrapVoid(await saves.insert(A));
    const v1 = visit("v1", "11:00");
    const [inside, outside] = await Promise.all([
      uow.run(async (tx) => {
        const found = await tx.saves.find(u1, st1);
        if (!found) throw new Error("Expected a save");
        return tx.saves.update({ ...found, visits: [...found.visits, v1] });
      }),
      saves.update({ ...A, memo: memo("外") }),
    ]);
    expect([inside, outside]).toEqual([OK, OK]);
    const found = await saves.find(u1, st1);
    expect(found?.memo).toBe("外");
    expect([[], [v1]]).toContainEqual(found?.visits);
  });

  it("TC-ports-unitOfWork-26 calls work four times at most under contention", async () => {
    unwrapVoid(await saves.insert(A));
    let calls = 0;
    const run = uow
      .run(async (tx) => {
        calls += 1;
        const found = await tx.saves.find(u1, st1);
        if (!found) throw new Error("Expected a save");
        return tx.saves.update({ ...found, visits: [visit("v1", "11:00")] });
      })
      .catch((error: unknown) => {
        if (!isConflict(error)) throw error;
        return "Conflict";
      });
    const outside = Array.from({ length: 100 }, (_, i) =>
      saves.update({ ...A, memo: memo(`外${i + 1}`) }),
    );
    expect(["Conflict", OK]).toContainEqual(await run);
    expect(await Promise.all(outside)).toEqual(outside.map(() => OK));
    expect(calls).toBeGreaterThanOrEqual(1);
    expect(calls).toBeLessThanOrEqual(4);
  });
});

describe("UnitOfWork<StoreTx>", () => {
  const uow = unitsOfWork.store;
  const storeA = publishedStore(1, "Luna", { links: [instagram("a")] });
  const storeB = publishedStore(2, "Sol", { links: [instagram("b")] });

  const writeBoth = async (tx: StoreTx) => {
    unwrap(await tx.stores.save(storeA, null));
    unwrap(await tx.stores.save(storeB, null));
  };

  it("TC-ports-unitOfWork-18 commits two aggregates of one repository", async () => {
    const result = await uow.run(async (tx) => {
      await writeBoth(tx);
      return "done";
    });
    expect(result).toBe("done");
    expect(await stores.findById(st1)).toEqual(storeA);
    expect(await stores.findById(st2)).toEqual(storeB);
  });

  it("TC-ports-unitOfWork-19 rolls two aggregates of one repository back", async () => {
    const run = uow.run(async (tx) => {
      await writeBoth(tx);
      throw ERROR;
    });
    await expect(run).rejects.toBe(ERROR);
    expect(await stores.findById(st1)).toBeNull();
    expect(await stores.findById(st2)).toBeNull();
  });

  it("TC-ports-unitOfWork-20 finds its own write by link, and outside does not", async () => {
    const key = linkKey("instagram:b");
    const result = await uow.run(async (tx) => {
      await writeBoth(tx);
      return [
        await tx.stores.findByLinkKey(key),
        await stores.findByLinkKey(key),
      ];
    });
    expect(result).toEqual([storeB, null]);
    expect(await stores.findByLinkKey(key)).toEqual(storeB);
  });

  it("TC-ports-unitOfWork-21 lets one of two scopes save with the same versions", async () => {
    unwrap(await stores.save(storeA, null));
    unwrap(await stores.save(storeB, null));
    const renameBoth = (name: string, error: Error) =>
      uow.run(async (tx) => {
        for (const store of [storeA, storeB]) {
          const result = await tx.stores.save(renamed(store, name), 1);
          if (!result.ok) throw error;
        }
        return name;
      });
    const [E1, E2] = [new Error("E1"), new Error("E2")];
    const [first, second] = await Promise.allSettled([
      renameBoth("X", E1),
      renameBoth("Y", E2),
    ]);
    const firstWon = first.status === "fulfilled";
    expect(firstWon ? second : first).toEqual({
      status: "rejected",
      reason: firstWon ? E2 : E1,
    });
    const winner = firstWon ? "X" : "Y";
    expect(firstWon ? first : second).toEqual({
      status: "fulfilled",
      value: winner,
    });
    for (const id of [st1, st2]) {
      expect(await stores.findById(id)).toMatchObject({
        name: winner,
        version: 2,
      });
    }
  });

  it("TC-ports-unitOfWork-25 never turns contention into a version conflict", async () => {
    unwrap(await stores.save(storeA, null));
    const rename = (name: string) =>
      uow.run(async (tx) => {
        const store = await tx.stores.findById(st1);
        if (!store) throw new Error("Expected a store");
        const result = await tx.stores.save(
          renamed(store, name),
          store.version,
        );
        if (!result.ok) throw new Error(result.error.kind);
        return name;
      });
    expect(await Promise.all([rename("X"), rename("Y")])).toEqual(["X", "Y"]);
    const found = await stores.findById(st1);
    expect(found?.version).toBe(3);
    expect(["X", "Y"]).toContain(nameOf(found));
  });
});

describe("UnitOfWork<AccountTx>", () => {
  const uow = unitsOfWork.account;

  it("TC-ports-unitOfWork-22 lets one of two scopes use a login link", async () => {
    const link = loginLink("h1");
    await loginLinks.insert(link);
    const results = await Promise.all(
      ["10:05", "10:06"].map((time) =>
        uow.run((tx) => tx.loginLinks.markUsed(used(link, time))),
      ),
    );
    expect(results).toContainEqual(OK);
    expect(results).toContainEqual(failure("AlreadyUsed"));
    expect(await loginLinks.find(tokenHash("h1"))).toEqual(
      used(link, results[0]?.ok ? "10:05" : "10:06"),
    );
  });

  const account = member(4, "a@example.com");
  const moveToAccount = async (tx: AccountTx) => {
    unwrapVoid(await tx.users.insert(account));
    await tx.attachments.moveTo(u1, u4);
    await tx.users.delete(u1);
  };

  it("TC-ports-unitOfWork-31 creates an account and moves a guest's saves to it", async () => {
    await seedUsersAndStores();
    unwrapVoid(await saves.insert(A));
    await uow.run(moveToAccount);
    expect(await users.findById(u4)).toEqual(account);
    expect(await users.findById(u1)).toBeNull();
    expect(await saves.find(u4, st1)).toEqual({ ...A, userId: u4 });
    expect(await saves.find(u1, st1)).toBeNull();
  });

  it("TC-ports-unitOfWork-32 rolls the move to an account back", async () => {
    await seedUsersAndStores();
    unwrapVoid(await saves.insert(A));
    const run = uow.run(async (tx) => {
      await moveToAccount(tx);
      throw ERROR;
    });
    await expect(run).rejects.toBe(ERROR);
    expect(await users.findById(u4)).toBeNull();
    expect(await users.findById(u1)).toEqual(guest(1));
    expect(await saves.find(u1, st1)).toEqual(A);
    expect(await saves.find(u4, st1)).toBeNull();
  });
});

describe("units of work with different Tx", () => {
  beforeEach(async () => {
    await seedUsersAndStores();
    unwrapVoid(await saves.insert(A));
  });

  it("TC-ports-unitOfWork-24 serializes moving a save and visiting it", async () => {
    const v1 = visit("v1", "11:00");
    const [, visited] = await Promise.all([
      unitsOfWork.account.run((tx) => tx.attachments.moveTo(u1, u2)),
      unitsOfWork.bookmark.run(async (tx) => {
        const found = await tx.saves.find(u1, st1);
        if (!found) return "none";
        unwrapVoid(
          await tx.saves.update({ ...found, visits: [...found.visits, v1] }),
        );
        return "updated";
      }),
    ]);
    expect(["updated", "none"]).toContain(visited);
    expect(await saves.find(u1, st1)).toBeNull();
    expect((await saves.find(u2, st1))?.visits).toEqual(
      visited === "updated" ? [v1] : [],
    );
  });

  it("TC-ports-unitOfWork-30 serializes a store that depends on a count and a save", async () => {
    const [, seen] = await Promise.all([
      unitsOfWork.store.run(async (tx) => {
        const n = await tx.savers.count(st1);
        const store = await tx.stores.findById(st1);
        if (!store) throw new Error("Expected a store");
        unwrap(await tx.stores.save(renamed(store, `n=${n}`), store.version));
      }),
      unitsOfWork.bookmark.run(async (tx) => {
        unwrapVoid(await tx.saves.insert(save(2, 1)));
        return nameOf(await tx.stores.findById(st1));
      }),
    ]);
    const name = nameOf(await stores.findById(st1));
    expect([
      ["n=2", "Luna"],
      ["n=1", "n=1"],
    ]).toContainEqual([name, seen]);
  });
});

describe("UnitOfWork<SurveyTx>", () => {
  const uow = unitsOfWork.survey;
  const S = survey(1);
  const store = publishedStore(1);

  const advance = async (tx: SurveyTx) => {
    unwrap(await tx.stores.save(store, null));
    unwrap(
      await tx.surveys.save(
        { ...S, status: { kind: "running", pageToken: "p2" } },
        1,
      ),
    );
  };

  beforeEach(() => surveys.insert(S));

  it("TC-ports-unitOfWork-27 commits a store and the progress of a survey together", async () => {
    await uow.run(advance);
    expect(await stores.findById(st1)).toEqual(store);
    expect((await surveys.findById(surveyId(1)))?.status).toEqual({
      kind: "running",
      pageToken: "p2",
    });
  });

  it("TC-ports-unitOfWork-28 rolls a store and the progress of a survey back", async () => {
    const run = uow.run(async (tx) => {
      await advance(tx);
      throw ERROR;
    });
    await expect(run).rejects.toBe(ERROR);
    expect(await stores.findById(st1)).toBeNull();
    expect(await surveys.findById(surveyId(1))).toEqual(S);
  });
});

describe("UnitOfWork<ReportTx>", () => {
  it("TC-ports-unitOfWork-29 rolls the resolution of a report back", async () => {
    await seedUsersAndStores();
    const R = report(1, 1, { createdAt: at("10:00") });
    await reports.insert(R);
    const run = unitsOfWork.report.run(async (tx: ReportTx) => {
      const found = await tx.reports.findById(reportId(1));
      if (!found) throw new Error("Expected a report");
      unwrap(
        await tx.reports.save({ ...found, status: { kind: "resolved" } }, 1),
      );
      throw ERROR;
    });
    await expect(run).rejects.toBe(ERROR);
    expect(await reports.findById(reportId(1))).toEqual(R);
  });
});
