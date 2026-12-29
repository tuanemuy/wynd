import type { Save, Visit } from "@repo/core/domain/bookmark/entity";
import { beforeEach, describe, expect, it } from "vitest";
import {
  at,
  ERROR,
  failure,
  member,
  memo,
  OK,
  publishedStore,
  race,
  repositories,
  save,
  seedUsersAndStores,
  storeId,
  unitsOfWork,
  unwrap,
  unwrapVoid,
  userId,
  visit,
} from "./fixtures";

const { saves, stores, users } = repositories;

const [u1, u2] = [userId(1), userId(2)];
const [st1, st2] = [storeId(1), storeId(2)];
const [v1, v2] = [visit("v1", "11:00"), visit("v2", "13:00")];

const add = async (...given: Save[]) => {
  for (const each of given) unwrapVoid(await saves.insert(each));
};

beforeEach(seedUsersAndStores);

describe("SaveRepository", () => {
  const A = save(1, 1);
  const full = save(1, 1, { visits: [v1, v2], memo: memo("窓際の席") });

  it("TC-ports-saveRepository-01 adds a save", async () => {
    expect(await saves.insert(A)).toEqual(OK);
    expect(await saves.find(u1, st1)).toEqual(A);
  });

  it("TC-ports-saveRepository-02 keeps the visits and the memo", async () => {
    await add(full);
    expect(await saves.find(u1, st1)).toEqual(full);
  });

  it("TC-ports-saveRepository-03 finds no save where there is none", async () => {
    expect(await saves.find(u1, st1)).toBeNull();
  });

  it("TC-ports-saveRepository-04 needs both the user and the store to match", async () => {
    await add(A);
    expect(await saves.find(u1, st2)).toBeNull();
    expect(await saves.find(u2, st1)).toBeNull();
  });

  it("TC-ports-saveRepository-05 refuses a second save of the same pair", async () => {
    await add(A);
    const second = save(1, 1, { savedAt: at("12:00"), memo: memo("別") });
    expect(await saves.insert(second)).toEqual(failure("AlreadySaved"));
    expect(await saves.find(u1, st1)).toEqual(A);
  });

  it("TC-ports-saveRepository-06 adds saves that share only a user or a store", async () => {
    await add(A);
    const [B, C] = [save(1, 2), save(2, 1)];
    expect(await saves.insert(B)).toEqual(OK);
    expect(await saves.insert(C)).toEqual(OK);
    expect(await saves.find(u1, st1)).toEqual(A);
    expect(await saves.find(u1, st2)).toEqual(B);
    expect(await saves.find(u2, st1)).toEqual(C);
  });

  it("TC-ports-saveRepository-07 lets one of two inserts of a pair win", async () => {
    const both = [
      { ...A, memo: memo("A") },
      { ...A, memo: memo("B") },
    ] as const;
    const { winner, loser, results } = await race(
      saves.insert(both[0]),
      saves.insert(both[1]),
    );
    expect(results[loser]).toEqual(failure("AlreadySaved"));
    expect(await saves.find(u1, st1)).toEqual(both[winner]);
    expect(await saves.listByUser(u1)).toHaveLength(1);
  });

  it("TC-ports-saveRepository-08 replaces a save", async () => {
    await add(A);
    const changed = { ...A, visits: [v1], memo: memo("また行く") };
    expect(await saves.update(changed)).toEqual(OK);
    expect(await saves.find(u1, st1)).toEqual(changed);
  });

  it("TC-ports-saveRepository-09 clears the visits and the memo", async () => {
    await add(full);
    expect(await saves.update({ ...full, visits: [], memo: null })).toEqual(OK);
    expect(await saves.find(u1, st1)).toEqual(A);
  });

  it("TC-ports-saveRepository-10 refuses to replace what is not saved", async () => {
    expect(await saves.update(A)).toEqual(failure("NotSaved"));
    expect(await saves.find(u1, st1)).toBeNull();
  });

  it("TC-ports-saveRepository-11 has no optimistic lock", async () => {
    await add(A);
    const R = unwrap({ ok: true, value: await saves.find(u1, st1) });
    expect(await saves.update({ ...R, memo: memo("A") })).toEqual(OK);
    expect(await saves.update({ ...R, memo: memo("B") })).toEqual(OK);
    expect((await saves.find(u1, st1))?.memo).toBe("B");
  });

  it("TC-ports-saveRepository-12 deletes a save", async () => {
    await add(A);
    expect(await saves.delete(u1, st1)).toBe(true);
    expect(await saves.find(u1, st1)).toBeNull();
    expect(await saves.listByUser(u1)).toEqual([]);
  });

  it("TC-ports-saveRepository-13 tells when there is nothing to delete", async () => {
    expect(await saves.delete(u1, st1)).toBe(false);
  });

  it("TC-ports-saveRepository-14 deletes only the given pair", async () => {
    const B = save(2, 1);
    await add(A, B);
    expect(await saves.delete(u1, st1)).toBe(true);
    expect(await saves.find(u2, st1)).toEqual(B);
  });

  it("TC-ports-saveRepository-15 starts anew after a delete", async () => {
    await add({ ...full, visits: [v1] });
    expect(await saves.delete(u1, st1)).toBe(true);
    const A2 = save(1, 1, { savedAt: at("12:00") });
    await add(A2);
    expect(await saves.find(u1, st1)).toEqual(A2);
  });

  it("TC-ports-saveRepository-16 lists nothing for a user without saves", async () => {
    expect(await saves.listByUser(u1)).toEqual([]);
  });

  it("TC-ports-saveRepository-17 lists the only save", async () => {
    await add(A);
    expect(await saves.listByUser(u1)).toEqual([A]);
  });

  it("TC-ports-saveRepository-18 lists the newest save first", async () => {
    const B = save(1, 2, { savedAt: at("12:00") });
    const C = save(1, 3, { savedAt: at("11:00") });
    await add(A, B, C);
    expect(await saves.listByUser(u1)).toEqual([B, C, A]);
  });

  it("TC-ports-saveRepository-19 orders saves of the same time by store", async () => {
    const first = save(1, 2);
    const second = save(1, 1);
    const third = save(1, 3, { savedAt: at("09:00") });
    await add(first, second, third);
    expect(await saves.listByUser(u1)).toEqual([second, first, third]);
  });

  it("TC-ports-saveRepository-20 lists only the saves of the user", async () => {
    await add(A, save(2, 2));
    expect(await saves.listByUser(u1)).toEqual([A]);
  });

  it("TC-ports-saveRepository-21 lists 200 saves", async () => {
    for (let n = 4; n <= 200; n += 1) {
      unwrap(await stores.save(publishedStore(n), null));
    }
    const all = Array.from({ length: 200 }, (_, i) => save(1, i + 1));
    await add(...all);
    expect(await saves.listByUser(u1)).toEqual(all);
  });

  it("TC-ports-saveRepository-25 counts nothing for a store without saves", async () => {
    expect(await saves.countByStore(st1)).toEqual({ saved: 0, visited: 0 });
  });

  it("TC-ports-saveRepository-26 counts savers, and those with a visit", async () => {
    await add(
      save(1, 1, { visits: [v1] }),
      save(2, 1),
      save(3, 1, {
        visits: [
          visit("v2", "11:00"),
          visit("v3", "12:00"),
          visit("v4", "13:00"),
        ],
      }),
      save(1, 2, { visits: [visit("v5", "11:00")] }),
    );
    expect(await saves.countByStore(st1)).toEqual({ saved: 3, visited: 2 });
  });

  it("TC-ports-saveRepository-27 counts what was just written", async () => {
    await add(A);
    unwrapVoid(await saves.update({ ...A, visits: [v1] }));
    expect(await saves.countByStore(st1)).toEqual({ saved: 1, visited: 1 });
    await add(save(2, 1));
    expect(await saves.countByStore(st1)).toEqual({ saved: 2, visited: 1 });
    await saves.delete(u1, st1);
    expect(await saves.countByStore(st1)).toEqual({ saved: 1, visited: 0 });
  });

  it("TC-ports-saveRepository-29 stops counting a save without visits as visited", async () => {
    await add({ ...A, visits: [v1] });
    unwrapVoid(await saves.update(A));
    expect(await saves.countByStore(st1)).toEqual({ saved: 1, visited: 0 });
  });

  it("TC-ports-saveRepository-30 keeps both visits of two scopes", async () => {
    await add(A);
    const append = (added: Visit) =>
      unitsOfWork.bookmark.run(async (tx) => {
        const found = await tx.saves.find(u1, st1);
        if (!found) throw new Error("Expected a save");
        const visits = [...found.visits, added];
        unwrapVoid(await tx.saves.update({ ...found, visits }));
        return added.id;
      });
    expect(await Promise.all([append(v1), append(v2)])).toEqual(["v1", "v2"]);
    const visits = (await saves.find(u1, st1))?.visits;
    expect(visits).toHaveLength(2);
    expect(visits).toEqual(expect.arrayContaining([v1, v2]));
  });

  it("TC-ports-saveRepository-22 lists nothing for a store without saves", async () => {
    expect(await saves.listByStore(st1)).toEqual([]);
  });

  it("TC-ports-saveRepository-23 lists the save of a store", async () => {
    await add(A);
    expect(await saves.listByStore(st1)).toEqual([A]);
  });

  it("TC-ports-saveRepository-24 lists the saves of one store only", async () => {
    const [B, C] = [save(2, 1), save(3, 1)];
    await add(A, B, C, save(1, 2));
    const listed = await saves.listByStore(st1);
    expect(listed).toHaveLength(3);
    expect(listed).toEqual(expect.arrayContaining([A, B, C]));
  });

  it("TC-ports-saveRepository-28 lists an updated save at once", async () => {
    await add(A);
    const updated = { ...A, memo: memo("また行く") };
    unwrapVoid(await saves.update(updated));
    expect(await saves.listByUser(u1)).toEqual([updated]);
    expect(await saves.listByStore(st1)).toEqual([updated]);
  });
});

describe("UserAttachments", () => {
  const move = () =>
    unitsOfWork.account.run((tx) => tx.attachments.moveTo(u2, u1));

  beforeEach(async () => {
    await users.delete(u1);
    unwrapVoid(await users.insert(member(1, "a@example.com")));
  });

  it("TC-ports-userAttachments-01 moves a save the account does not have", async () => {
    const S = save(2, 1, {
      savedAt: at("09:00"),
      visits: [v1],
      memo: memo("窓際"),
    });
    await add(S);
    await move();
    expect(await saves.find(u1, st1)).toEqual({ ...S, userId: u1 });
    expect(await saves.find(u2, st1)).toBeNull();
  });

  it("TC-ports-userAttachments-02 combines saves of the same store", async () => {
    const later = visit("v2", "12:00");
    await add(
      save(1, 1, { visits: [v1] }),
      save(2, 1, {
        savedAt: at("09:00"),
        visits: [later],
        memo: memo("窓際"),
      }),
    );
    await move();
    expect(await saves.find(u1, st1)).toEqual(
      save(1, 1, {
        savedAt: at("09:00"),
        visits: [v1, later],
        memo: memo("窓際"),
      }),
    );
    expect(await saves.find(u2, st1)).toBeNull();
  });

  it("TC-ports-userAttachments-03 keeps one visit per id and the account's memo", async () => {
    await add(
      save(1, 1, { visits: [v1], memo: memo("T") }),
      save(2, 1, { visits: [v1], memo: memo("S") }),
    );
    await move();
    expect(await saves.find(u1, st1)).toMatchObject({
      visits: [v1],
      memo: "T",
    });
  });

  it("TC-ports-userAttachments-04 moves every save", async () => {
    await add(save(2, 1), save(2, 2), save(1, 3));
    await move();
    expect(await saves.listByUser(u1)).toEqual([
      save(1, 1),
      save(1, 2),
      save(1, 3),
    ]);
    expect(await saves.listByUser(u2)).toEqual([]);
  });

  it("TC-ports-userAttachments-05 leaves the account alone when there is nothing to move", async () => {
    const T = save(1, 1, { memo: memo("T") });
    await add(T);
    await move();
    expect(await saves.listByUser(u1)).toEqual([T]);
    expect(await saves.listByUser(u2)).toEqual([]);
  });

  it("TC-ports-userAttachments-06 rolls the move back", async () => {
    const S = save(2, 1);
    await add(S);
    const run = unitsOfWork.account.run(async (tx) => {
      await tx.attachments.moveTo(u2, u1);
      throw ERROR;
    });
    await expect(run).rejects.toBe(ERROR);
    expect(await saves.find(u2, st1)).toEqual(S);
    expect(await saves.find(u1, st1)).toBeNull();
  });
});
