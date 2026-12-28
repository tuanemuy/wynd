import { env } from "cloudflare:test";
import { createUserDirectory } from "@repo/core/domain/account/userDirectory";
import { createSaverCounter } from "@repo/core/domain/bookmark/saverCounter";
import { beforeEach, describe, expect, it } from "vitest";
import { createSaveRepository } from "../repositories/saveRepository";
import { createUserRepository } from "../repositories/userRepository";
import { createRepository } from "../unitOfWork";
import {
  guest,
  member,
  publishedStore,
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

const [u0, u1, u2] = [userId(9), userId(1), userId(2)];
const [st1, st2] = [storeId(1), storeId(2)];

describe("UserDirectory", () => {
  const directory = createRepository(env.DB, (scope) =>
    createUserDirectory(createUserRepository(scope)),
  );

  it("TC-ports-userDirectory-01 knows guests and accounts", async () => {
    unwrapVoid(await users.insert(guest(1)));
    unwrapVoid(await users.insert(member(2, "a@example.com")));
    expect(await directory.exists(u1)).toBe(true);
    expect(await directory.exists(u2)).toBe(true);
  });

  it("TC-ports-userDirectory-02 does not know an unknown user", async () => {
    expect(await directory.exists(u1)).toBe(false);
  });

  it("TC-ports-userDirectory-03 forgets a deleted user", async () => {
    unwrapVoid(await users.insert(guest(1)));
    await users.delete(u1);
    expect(await directory.exists(u1)).toBe(false);
  });

  it("TC-ports-userDirectory-04 answers inside a scope", async () => {
    unwrapVoid(await users.insert(guest(1)));
    const found = await unitsOfWork.bookmark.run(async (tx) => [
      await tx.users.exists(u1),
      await tx.users.exists(u2),
    ]);
    expect(found).toEqual([true, false]);
  });

  it("TC-ports-userDirectory-05 leaves no save of a user deleted at the same time", async () => {
    unwrapVoid(await users.insert(guest(1)));
    unwrapVoid(await users.insert(member(9, "a@example.com")));
    unwrap(await stores.save(publishedStore(1), null));
    const results = await Promise.all([
      unitsOfWork.account.run(async (tx) => {
        await tx.attachments.moveTo(u1, u0);
        await tx.users.delete(u1);
        return "A";
      }),
      unitsOfWork.bookmark.run(async (tx) => {
        if (await tx.users.exists(u1)) {
          unwrapVoid(await tx.saves.insert(save(1, 1)));
        }
        return "B";
      }),
    ]);
    expect(results).toEqual(["A", "B"]);
    expect(await users.findById(u1)).toBeNull();
    expect(await saves.find(u1, st1)).toBeNull();
  });
});

describe("SaverCounter", () => {
  const savers = createRepository(env.DB, (scope) =>
    createSaverCounter(createSaveRepository(scope)),
  );
  const add = async (...given: ReturnType<typeof save>[]) => {
    for (const each of given) unwrapVoid(await saves.insert(each));
  };

  beforeEach(seedUsersAndStores);

  it("TC-ports-saverCounter-01 counts nothing without saves", async () => {
    expect(await savers.count(st1)).toBe(0);
  });

  it("TC-ports-saverCounter-02 counts people, not visits", async () => {
    await add(
      save(1, 1, { visits: [visit("v1", "11:00"), visit("v2", "12:00")] }),
      save(2, 1),
      save(1, 2),
    );
    expect(await savers.count(st1)).toBe(2);
  });

  it("TC-ports-saverCounter-03 follows a save to another store", async () => {
    await add(save(1, 2), save(2, 1));
    await add(save(1, 1));
    await saves.delete(u1, st2);
    expect(await savers.count(st1)).toBe(2);
    expect(await savers.count(st2)).toBe(0);
  });

  it("TC-ports-saverCounter-04 stops counting a deleted save", async () => {
    await add(save(1, 1), save(2, 1));
    await saves.delete(u1, st1);
    expect(await savers.count(st1)).toBe(1);
  });

  it("TC-ports-saverCounter-05 counts a save just added", async () => {
    await add(save(1, 1));
    await add(save(2, 1));
    expect(await savers.count(st1)).toBe(2);
  });

  it("TC-ports-saverCounter-06 counts the writes of its own scope only", async () => {
    const counts = await unitsOfWork.bookmark.run(async (tx) => {
      unwrapVoid(await tx.saves.insert(save(1, 1)));
      return [await tx.savers.count(st1), await savers.count(st1)];
    });
    expect(counts).toEqual([1, 0]);
    expect(await savers.count(st1)).toBe(1);
  });

  it("TC-ports-saverCounter-07 answers inside a scope", async () => {
    await add(save(1, 1));
    expect(await unitsOfWork.bookmark.run((tx) => tx.savers.count(st1))).toBe(
      1,
    );
  });
});
