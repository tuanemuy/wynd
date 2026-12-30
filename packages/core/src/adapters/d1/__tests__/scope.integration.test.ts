import { env } from "cloudflare:test";
import type { D1Database } from "@cloudflare/workers-types";
import { isSystemError } from "@repo/core/application/errors";
import type { BookmarkTx } from "@repo/core/domain/bookmark/transaction";
import type { UserId } from "@repo/core/domain/shared/id";
import { isConflict } from "@repo/core/domain/shared/ports/unitOfWork";
import type { StoreLink } from "@repo/core/domain/store/valueObject";
import { asc, count, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { createD1UnitsOfWork } from "../persistence";
import { createSaveRepository } from "../repositories/saveRepository";
import { createStoreRepository } from "../repositories/storeRepository";
import { toStoreRow } from "../repositories/storeRow";
import { createUserRepository } from "../repositories/userRepository";
import { saves, stores, users } from "../schema";
import type { Scope } from "../scope";
import { createRepository, createUnitOfWork } from "../unitOfWork";
import {
  draftStore,
  guest,
  instagram,
  linkKey,
  loginLink,
  member,
  memo,
  place,
  publishedStore,
  report,
  reportId,
  repositories,
  save,
  seedUsersAndStores,
  storeId,
  survey,
  surveyId,
  unitsOfWork,
  unwrap,
  unwrapVoid,
  used,
  userId,
  visit,
  website,
} from "./fixtures";

/** The database, with a step that runs right before each commit. */
const committingAfter = (
  step: (commit: number) => Promise<unknown>,
): D1Database => {
  let commits = 0;
  return {
    prepare: (query: string) => env.DB.prepare(query),
    batch: async (statements: Parameters<D1Database["batch"]>[0]) => {
      commits += 1;
      await step(commits);
      return env.DB.batch(statements);
    },
  } as D1Database;
};

/** The database, which refuses a value that D1 refuses and Miniflare takes. */
const withValueLimit = {
  prepare: (query: string) => {
    const statement = env.DB.prepare(query);
    return {
      bind: (...values: unknown[]) => {
        for (const value of values) {
          if (new TextEncoder().encode(String(value)).length > 2_000_000) {
            throw new Error("string or blob too big: SQLITE_TOOBIG");
          }
        }
        return statement.bind(...values);
      },
    };
  },
  batch: (statements: Parameters<D1Database["batch"]>[0]) =>
    env.DB.batch(statements),
} as D1Database;

/** The database, whose answers to the matching reads arrive later. */
const answeringLate = (late: RegExp) =>
  ({
    prepare: (query: string) => ({
      bind: (...values: unknown[]) => {
        const statement = env.DB.prepare(query).bind(...values);
        const raw = statement.raw.bind(statement);
        return Object.assign(statement, {
          raw: async () => {
            const rows = await raw();
            if (late.test(query)) {
              await new Promise((resolve) => setTimeout(resolve, 20));
            }
            return rows;
          },
        });
      },
    }),
    batch: (statements: Parameters<D1Database["batch"]>[0]) =>
      env.DB.batch(statements),
  }) as unknown as D1Database;

/** The database, and how much is sent to it. */
const recording = () => {
  const sent = { reads: 0, characters: 0, committed: 0, statements: 0 };
  const sizes = new WeakMap<object, number>();
  const d1 = {
    prepare: (query: string) => ({
      bind: (...values: unknown[]) => {
        const statement = env.DB.prepare(query).bind(...values);
        const size = values.reduce<number>((n, v) => n + String(v).length, 0);
        sent.characters += size;
        sizes.set(statement, size);
        const raw = statement.raw.bind(statement);
        return Object.assign(statement, {
          raw: () => {
            sent.reads += 1;
            return raw();
          },
        });
      },
    }),
    batch: (statements: Parameters<D1Database["batch"]>[0]) => {
      sent.statements += statements.length;
      for (const each of statements) sent.committed += sizes.get(each) ?? 0;
      return env.DB.batch(statements);
    },
  } as unknown as D1Database;
  return { d1, sent };
};

const execute = (query: string) => env.DB.prepare(query).run();

/** Reads the scope directly, instead of through a repository. */
const scopeOn = (d1: D1Database) => createUnitOfWork(d1, (scope) => scope);
const direct = scopeOn(env.DB);

const errorOf = (promise: Promise<unknown>): Promise<unknown> =>
  promise.then(
    () => {
      throw new Error("Expected a rejection");
    },
    (error: unknown) => error,
  );

const isSystemErrorWith = (code: string) => (error: unknown) =>
  isSystemError(error) && error.code === code;

const note = (scope: Scope) => scope.put(users, { ...row(9), id: "noted" });
const row = (n: number) => ({
  id: userId(n),
  email: null,
  role: null,
  createdAt: guest(n).createdAt,
});

const countUsers = (scope: Scope) =>
  scope.read((db) => db.select({ n: count() }).from(users).get());

describe("retries", () => {
  const addUser = (n: number) =>
    repositories.users.insert(guest(n)).then(unwrapVoid);

  it("succeeds on the fourth call when three commits failed", async () => {
    let calls = 0;
    const uow = scopeOn(
      committingAfter(async (commit) => {
        if (commit <= 3) await addUser(commit);
      }),
    );
    const seen = await uow.run(async (scope) => {
      calls += 1;
      note(scope);
      return (await countUsers(scope))?.n;
    });
    expect(calls).toBe(4);
    expect(seen).toBe(4);
  });

  it("gives up with Conflict after the fourth call", async () => {
    let calls = 0;
    const error = await errorOf(
      scopeOn(committingAfter(addUser)).run(async (scope) => {
        calls += 1;
        await countUsers(scope);
        note(scope);
      }),
    );
    expect(isConflict(error)).toBe(true);
    expect(calls).toBe(4);
    expect(await repositories.users.findById(userId(4))).not.toBeNull();
    expect(
      await env.DB.prepare("SELECT 1 FROM users WHERE id = 'noted'").first(),
    ).toBeNull();
  });

  it("gives up on a single call after 21 attempts, as a failure of the database", async () => {
    let calls = 0;
    const noting = createRepository(committingAfter(addUser), (scope) => ({
      noteCount: async () => {
        calls += 1;
        await countUsers(scope);
        note(scope);
      },
    }));
    const error = await errorOf(noting.noteCount());
    expect(error).toSatisfy(isSystemErrorWith("DATABASE_ERROR"));
    expect(isConflict(error)).toBe(false);
    expect(calls).toBe(21);
  });

  it("runs work again when it threw because of a mix of old and new data", async () => {
    unwrapVoid(await repositories.users.insert(guest(1)));
    let calls = 0;
    const result = await direct.run(async (scope) => {
      calls += 1;
      const before = await countUsers(scope);
      if (calls === 1) await addUser(2);
      const after = await countUsers(scope);
      if (before?.n !== after?.n) throw new Error("Impossible");
      return after?.n;
    });
    expect(result).toBe(2);
    expect(calls).toBe(2);
  });

  it("runs work again when it threw and only its last query changed", async () => {
    let calls = 0;
    const run = direct.run(async (scope) => {
      calls += 1;
      await scope.lookup(users, { id: userId(1) });
      const seen = await countUsers(scope);
      if (calls === 1) await addUser(2);
      throw new Error(`seen ${seen?.n}`);
    });
    await expect(run).rejects.toThrow("seen 1");
    expect(calls).toBe(2);
  });

  it("does not run work again when it threw on data that still holds", async () => {
    let calls = 0;
    const thrown = new Error("thrown by work");
    const run = direct.run(async (scope) => {
      calls += 1;
      await countUsers(scope);
      await countUsers(scope);
      throw thrown;
    });
    await expect(run).rejects.toBe(thrown);
    expect(calls).toBe(1);
  });

  it("does not repeat a scope that failed in the database", async () => {
    let calls = 0;
    const run = direct.run(async (scope) => {
      calls += 1;
      await scope.read((db) => db.select({ x: sql`nothing` }).from(users));
    });
    expect(await errorOf(run)).toSatisfy(isSystemErrorWith("DATABASE_ERROR"));
    expect(calls).toBe(1);
  });
});

describe("an error of work", () => {
  const thrown = new Error("thrown by work");
  const outage = new Error("D1_ERROR: Network connection lost.");

  it("stays reachable when the reads can't be validated", async () => {
    const uow = scopeOn(committingAfter(() => Promise.reject(outage)));
    const error = await errorOf(
      uow.run(async (scope) => {
        await countUsers(scope);
        await countUsers(scope);
        throw thrown;
      }),
    );
    expect(error).toSatisfy(isSystemErrorWith("DATABASE_ERROR"));
    const { errors } = (error as Error).cause as AggregateError;
    expect(errors[0]).toBe(thrown);
    expect((errors[1] as Error).cause).toBe(outage);
  });

  it("is judged by reads that came after a write", async () => {
    let calls = 0;
    const uow = scopeOn(
      committingAfter(async (commit) => {
        if (commit === 1) unwrapVoid(await repositories.users.insert(guest(1)));
      }),
    );
    const run = uow.run(async (scope) => {
      calls += 1;
      note(scope);
      await countUsers(scope);
      await countUsers(scope);
      throw thrown;
    });
    await expect(run).rejects.toBe(thrown);
    expect(calls).toBe(2);
    expect((await direct.run(countUsers))?.n).toBe(1);
  });
});

describe("an error of work after a value that can't be written", () => {
  const thrown = new Error("thrown by work");
  const invalid = { ...guest(1), createdAt: new Date(Number.NaN) };

  it("is thrown when the write is the last call", async () => {
    const run = unitsOfWork.account.run(async (tx) => {
      await tx.users.findById(userId(2));
      unwrapVoid(await tx.users.insert(invalid));
      throw thrown;
    });
    await expect(run).rejects.toBe(thrown);
  });

  it("is thrown when a query comes after the write", async () => {
    const run = direct.run(async (scope) => {
      unwrapVoid(await createUserRepository(scope).insert(invalid));
      await countUsers(scope);
      throw thrown;
    });
    await expect(run).rejects.toBe(thrown);
  });

  it("is thrown when D1 refuses the size of the value", async () => {
    const run = scopeOn(withValueLimit).run(async (scope) => {
      await countUsers(scope);
      await countUsers(scope);
      scope.put(users, { ...row(1), id: "a".repeat(2_000_001) });
      throw thrown;
    });
    await expect(run).rejects.toBe(thrown);
  });

  it("makes work run again when a read before the write no longer holds", async () => {
    let calls = 0;
    const uow = scopeOn(
      committingAfter(async (commit) => {
        if (commit === 1) unwrapVoid(await repositories.users.insert(guest(2)));
      }),
    );
    const run = uow.run(async (scope) => {
      calls += 1;
      await countUsers(scope);
      unwrapVoid(await createUserRepository(scope).insert(invalid));
      await countUsers(scope);
      throw thrown;
    });
    await expect(run).rejects.toBe(thrown);
    expect(calls).toBe(2);
  });
});

describe("calls made at once", () => {
  const [u1, st1, st2] = [userId(1), storeId(1), storeId(2)];
  const none = /^$/;
  const count = /count\(\*\)/;
  const list = /order by/;

  beforeEach(async () => {
    await seedUsersAndStores();
    unwrapVoid(await repositories.saves.insert(save(1, 1)));
  });

  const once = async (
    late: RegExp,
    work: (tx: BookmarkTx) => Promise<unknown>,
  ) => {
    let calls = 0;
    const result = await createD1UnitsOfWork(answeringLate(late)).bookmark.run(
      (tx) => {
        calls += 1;
        return work(tx);
      },
    );
    expect(calls).toBe(1);
    return result;
  };

  it("commits a count next to a delete, after a write", async () => {
    const result = await once(none, async ({ saves, savers }) => {
      unwrapVoid(await saves.update(save(1, 1, { memo: memo("A") })));
      return Promise.all([savers.count(st1), saves.delete(u1, st1)]);
    });
    expect(result).toEqual([1, true]);
    expect(await repositories.saves.find(u1, st1)).toBeNull();
  });

  it("commits a count whose answer comes after an insert", async () => {
    const result = await once(count, ({ saves, savers }) =>
      Promise.all([savers.count(st2), saves.insert(save(1, 2))]),
    );
    expect(result).toEqual([0, { ok: true, value: undefined }]);
    expect(await repositories.saves.find(u1, st2)).toEqual(save(1, 2));
  });

  it("commits a list whose answer comes after an insert", async () => {
    const result = await once(list, ({ saves }) =>
      Promise.all([saves.listByUser(u1), saves.insert(save(1, 2))]),
    );
    expect(result).toEqual([[save(1, 1)], { ok: true, value: undefined }]);
    expect(await repositories.saves.find(u1, st2)).toEqual(save(1, 2));
  });

  it("asks once for the records of a read and of writes", async () => {
    const { d1, sent } = recording();
    await scopeOn(d1).run((scope) =>
      Promise.all([
        scope.lookup(saves, { userId: u1, storeId: st1 }, []),
        createSaveRepository(scope).insert(save(1, 2)),
        createSaveRepository(scope).insert(save(1, 3)),
      ]),
    );
    expect(sent.reads).toBe(1);
  });

  it("commits next to a query that failed", async () => {
    await direct.run(async (scope) => {
      const broken = scope.read((db) =>
        db.select({ x: sql`nothing` }).from(users),
      );
      await Promise.allSettled([broken, countUsers(scope)]);
      note(scope);
    });
    expect((await direct.run(countUsers))?.n).toBe(4);
  });

  it("lets one of two writes of the same record see the other", async () => {
    const link = loginLink("h1");
    await repositories.loginLinks.insert(link);
    await repositories.reports.insert(report(1, 1));
    await repositories.surveys.insert(survey(1));
    const kinds = (results: readonly { ok: boolean }[]) =>
      results.map(({ ok }) => ok);

    const marked = await unitsOfWork.account.run(({ loginLinks }) =>
      Promise.all([
        loginLinks.markUsed(used(link, "10:05")),
        loginLinks.markUsed(used(link, "10:06")),
      ]),
    );
    expect(kinds(marked)).toEqual([true, false]);
    expect(await repositories.loginLinks.find(link.tokenHash)).toEqual(
      used(link, "10:05"),
    );
    const reported = await unitsOfWork.report.run(({ reports }) =>
      Promise.all([
        reports.save(report(1, 1), 1),
        reports.save(report(1, 1), 1),
      ]),
    );
    expect(kinds(reported)).toEqual([true, false]);
    const surveyed = await unitsOfWork.survey.run(({ surveys }) =>
      Promise.all([surveys.save(survey(1), 1), surveys.save(survey(1), 1)]),
    );
    expect(kinds(surveyed)).toEqual([true, false]);
  });

  it("goes on with the next write after one of the same record threw", async () => {
    const seen: string[] = [];
    await direct.run(async (scope) => {
      const first = scope.inTurn("a", async () => {
        await countUsers(scope);
        seen.push("first");
        throw new Error("first");
      });
      const second = scope.inTurn("a", async () => {
        seen.push("second");
      });
      await Promise.allSettled([first, second]);
    });
    expect(seen).toEqual(["first", "second"]);
  });

  it("moves saves along a chain of users without losing one", async () => {
    unwrapVoid(
      await repositories.saves.insert(save(2, 1, { memo: memo("two") })),
    );
    const visits = [visit("v1", "11:00")];
    unwrapVoid(await repositories.saves.update(save(1, 1, { visits })));
    await unitsOfWork.account.run(({ attachments }) =>
      Promise.all([
        attachments.moveTo(u1, userId(2)),
        attachments.moveTo(userId(2), userId(3)),
      ]),
    );
    expect(await repositories.saves.listByUser(u1)).toEqual([]);
    expect(await repositories.saves.listByUser(userId(2))).toEqual([]);
    expect(await repositories.saves.listByUser(userId(3))).toEqual([
      save(3, 1, { memo: memo("two"), visits }),
    ]);
  });

  it("refuses to commit while a write waits for its turn", async () => {
    let pending: Promise<unknown> | undefined;
    const run = unitsOfWork.bookmark.run(async ({ saves }) => {
      const first = saves.delete(u1, st1);
      pending = saves.insert(save(1, 1)).catch(() => undefined);
      await first;
    });
    await expect(run).rejects.toThrow("before its calls had finished");
    await pending;
    expect(await repositories.saves.find(u1, st1)).toEqual(save(1, 1));
  });
});

describe("validation of reads", () => {
  /** Whether a scope that reads and writes runs again after the change. */
  const reruns = async (
    read: (scope: Scope) => Promise<unknown>,
    change: () => Promise<unknown>,
  ) => {
    let calls = 0;
    const uow = scopeOn(
      committingAfter(async (commit) => {
        if (commit === 1) await change();
      }),
    );
    await uow.run(async (scope) => {
      calls += 1;
      await read(scope);
      note(scope);
    });
    return calls > 1;
  };

  const user = (id: string) => (scope: Scope) =>
    scope.read((db) => db.select().from(users).where(eq(users.id, id)).get());
  const byId = (scope: Scope) =>
    scope.read((db) =>
      db.select({ id: stores.id }).from(stores).orderBy(asc(stores.createdAt)),
    );
  const unordered = (scope: Scope) =>
    scope.read((db) =>
      db.select({ id: users.id, createdAt: users.createdAt }).from(users),
    );
  const [u1, st1] = [userId(1), storeId(1)];

  beforeEach(async () => {
    await seedUsersAndStores();
    await execute("UPDATE stores SET created_at = version");
    await execute(
      `UPDATE stores SET created_at = CASE id WHEN '${st1}' THEN 1 WHEN '${storeId(2)}' THEN 2 ELSE 3 END`,
    );
  });

  it.each<[string, (scope: Scope) => Promise<unknown>, string]>([
    [
      "a row that was missing appears",
      user("x"),
      "INSERT INTO users VALUES ('x', NULL, NULL, 0)",
    ],
    ["a row is deleted", user(u1), `DELETE FROM users WHERE id = '${u1}'`],
    [
      "a value changes by 1",
      user(u1),
      `UPDATE users SET created_at = created_at + 1 WHERE id = '${u1}'`,
    ],
    [
      "a null gets a value",
      user(u1),
      `UPDATE users SET email = 'a@example.com', role = 'member' WHERE id = '${u1}'`,
    ],
    [
      "a list gains a row",
      byId,
      "INSERT INTO stores (id, kind, created_at, version) VALUES ('x', 'merged', 9, 1)",
    ],
    [
      "a list loses its last row",
      byId,
      `DELETE FROM store_links WHERE store_id = '${storeId(3)}'; DELETE FROM stores WHERE id = '${storeId(3)}'`,
    ],
    [
      "a list changes its order only",
      byId,
      `UPDATE stores SET created_at = 4 WHERE id = '${st1}'`,
    ],
    [
      "one row of an unordered list changes",
      unordered,
      `UPDATE users SET created_at = 0 WHERE id = '${u1}'`,
    ],
  ])("runs again when %s", async (_, read, change) => {
    const statements = change.split("; ").map((each) => env.DB.prepare(each));
    expect(await reruns(read, () => env.DB.batch(statements))).toBe(true);
  });

  it.each<[string, (scope: Scope) => Promise<unknown>, string]>([
    [
      "another row changes",
      user(u1),
      `UPDATE users SET created_at = 0 WHERE id = '${userId(2)}'`,
    ],
    ["a column it did not read changes", byId, "UPDATE stores SET version = 9"],
    [
      "the rows of an unordered list only move",
      unordered,
      `UPDATE users SET rowid = 99 WHERE id = '${u1}'`,
    ],
  ])("does not run again when %s", async (_, read, change) => {
    expect(await reruns(read, () => execute(change))).toBe(false);
  });

  it("does not let two scopes each act on what the other changes", async () => {
    // Each deletes its save only while the other one exists.
    for (const each of [save(1, 1), save(2, 1)]) {
      unwrapVoid(await repositories.saves.insert(each));
    }
    const leave = (own: number, other: number) =>
      unitsOfWork.bookmark.run(async (tx) => {
        if (await tx.saves.find(userId(other), st1)) {
          await tx.saves.delete(userId(own), st1);
        }
      });
    await Promise.all([leave(1, 2), leave(2, 1)]);
    expect((await repositories.saves.countByStore(st1)).saved).toBe(1);
  });
});

describe("lookup", () => {
  const [u1, u2, u3] = [1, 2, 3].map((n) => ({ id: userId(n) })) as [
    { id: UserId },
    { id: UserId },
    { id: UserId },
  ];

  it("finds the writes of its scope and what the database has", async () => {
    unwrapVoid(await repositories.users.insert(guest(1)));
    unwrapVoid(await repositories.users.insert(guest(2)));
    const found = await direct.run(async (scope) => {
      scope.remove(users, u1);
      scope.put(users, row(3));
      return Promise.all([
        scope.lookup(users, u1),
        scope.lookup(users, u2),
        scope.lookup(users, u3),
        scope.lookup(users, u3, ["createdAt"]),
        scope.lookup(users, { id: userId(4) }),
      ]);
    });
    expect(found).toEqual([
      undefined,
      row(2),
      row(3),
      { createdAt: row(3).createdAt },
      undefined,
    ]);
  });

  it("makes one query of lookups made at once, and asks once per key", async () => {
    const { d1, sent } = recording();
    await scopeOn(d1).run(async (scope) => {
      await Promise.all([1, 2, 1].map((n) => scope.lookup(users, row(n))));
      await scope.lookup(users, row(2));
      note(scope);
      await scope.lookup(users, { id: "noted" });
    });
    expect(sent.reads).toBe(1);
  });

  it.each([
    ["appears", 9, "INSERT INTO users VALUES (:id, NULL, NULL, 0)"],
    ["disappears", 1, "DELETE FROM users WHERE id = :id"],
    [
      "changes",
      1,
      "UPDATE users SET created_at = created_at + 1 WHERE id = :id",
    ],
  ])("runs again when a row %s, also after a write", async (_, n, change) => {
    unwrapVoid(await repositories.users.insert(guest(1)));
    let calls = 0;
    const uow = scopeOn(
      committingAfter(async (commit) => {
        if (commit === 1)
          await execute(change.replace(":id", `'${userId(n)}'`));
      }),
    );
    await uow.run(async (scope) => {
      calls += 1;
      note(scope);
      await scope.lookup(users, { id: userId(n) });
    });
    expect(calls).toBe(2);
  });

  it("does not run again when only another column changes", async () => {
    unwrapVoid(await repositories.users.insert(guest(1)));
    let calls = 0;
    const uow = scopeOn(
      committingAfter(() => execute("UPDATE users SET created_at = 0")),
    );
    await uow.run(async (scope) => {
      calls += 1;
      await scope.lookup(users, u1, ["email"]);
      note(scope);
    });
    expect(calls).toBe(1);
  });
});

describe("size of a scope", () => {
  // Every isolate has 128 MB, and a retry starts from nothing.
  it("moves 2,000 saves in a few round trips, sending each a few times", async () => {
    const count = 2000;
    unwrapVoid(await repositories.users.insert(guest(1)));
    unwrapVoid(await repositories.users.insert(member(2, "a@example.com")));
    const all = Array.from({ length: count }, (_, i) =>
      save(1, i + 1, {
        memo: memo("メ".repeat(100)),
        visits: [1, 2, 3, 4, 5].map((n) => visit(userId(n), `11:0${n}`)),
      }),
    );
    const shared = all
      .slice(0, 500)
      .map((each) => ({ ...each, userId: userId(2), visits: [] }));
    await direct.run(async (scope) => {
      for (const { storeId } of all) {
        scope.put(stores, toStoreRow({ ...publishedStore(1), id: storeId }));
      }
      const repository = createSaveRepository(scope);
      await Promise.all([...all, ...shared].map(repository.insert));
    });

    const { d1, sent } = recording();
    await createD1UnitsOfWork(d1).account.run(async (tx) => {
      await tx.attachments.moveTo(userId(1), userId(2));
      expect(await tx.users.delete(userId(1))).toBe(true);
    });

    expect(await repositories.saves.listByUser(userId(2))).toHaveLength(count);
    expect(await repositories.saves.listByUser(userId(1))).toEqual([]);
    expect(await repositories.users.findById(userId(1))).toBeNull();
    expect(sent.reads).toBeLessThanOrEqual(6);
    expect(sent.statements).toBeLessThanOrEqual(10);
    expect(sent.characters).toBeLessThan(5 * JSON.stringify(all).length);
  });

  it("commits what it read and wrote once, however they alternate", async () => {
    await seedUsersAndStores();
    const committed = async (steps: number) => {
      const { d1, sent } = recording();
      await scopeOn(d1).run(async (scope) => {
        for (let n = 0; n < steps; n += 1) {
          scope.put(users, { ...row(1), id: `${steps} ${n}` });
          await countUsers(scope);
        }
      });
      return sent.committed;
    };
    expect(await committed(200)).toBeLessThan(5 * (await committed(50)));
  });
});

describe("values", () => {
  it("reads, writes and compares rows larger than one parameter", async () => {
    await seedUsersAndStores();
    const large = [1, 2, 3].map((n) =>
      save(1, n, { visits: [visit('あ"\\'.repeat(110_000), "11:00")] }),
    );
    for (const each of large) {
      unwrapVoid(await repositories.saves.insert(each));
    }
    await scopeOn(withValueLimit).run(async (scope) => {
      const all = () =>
        scope.read((db) => db.select().from(saves).orderBy(asc(saves.storeId)));
      const rows = await all();
      for (const each of rows) scope.put(saves, { ...each, memo: "memo" });
      expect(await all()).toEqual(
        rows.map((each) => ({ ...each, memo: "memo" })),
      );
      const [first] = rows;
      const key = { userId: userId(1), storeId: storeId(1) };
      expect(await scope.lookup(saves, key)).toEqual({
        ...first,
        memo: "memo",
      });
    });
    expect(await repositories.saves.find(userId(1), storeId(3))).toEqual({
      ...large[2],
      memo: "memo",
    });
  });

  it("keeps whole coordinates as floating point, also before the commit", async () => {
    const readTypes = (scope: Scope) =>
      scope.read((db) =>
        db
          .select({
            type: sql`typeof(${stores.lat})`,
            half: sql`${stores.lat} / 2`,
          })
          .from(stores)
          .get(),
      );
    const inside = await direct.run(async (scope) => {
      const store = publishedStore(1, "Luna", { place: place(35, 139) });
      unwrap(await createStoreRepository(scope).save(store, null));
      return readTypes(scope);
    });
    expect(inside).toEqual({ type: "real", half: 17.5 });
    expect(await direct.run(readTypes)).toEqual(inside);
  });

  it("accepts text with a lone surrogate", async () => {
    const store = publishedStore(1, "Luna", {
      profile: { iconKey: null, bio: "a\ud800b" },
    });
    unwrap(await repositories.stores.save(store, null));
    await unitsOfWork.store.run(async (tx) => {
      const found = unwrap({
        ok: true,
        value: await tx.stores.findById(storeId(1)),
      });
      expect(found).toMatchObject({ profile: { bio: "a\uFFFDb" } });
      unwrap(await tx.stores.save(found, 1));
    });
  });

  it("stores quotes, line breaks and other scripts as they are", async () => {
    const bio = `'"\\\n\t%_?$1 👩‍👩‍👧 \u0000 end`;
    const store = publishedStore(1, "Luna", {
      profile: { iconKey: null, bio },
    });
    unwrap(await repositories.stores.save(store, null));
    expect(await repositories.stores.findById(storeId(1))).toEqual(store);
  });

  it("applies the last write of a row", async () => {
    await direct.run(async (scope) => {
      scope.put(users, row(1));
      scope.remove(users, { id: userId(1) });
      scope.put(users, row(2));
      scope.remove(users, { id: userId(2) });
      scope.put(users, row(2));
    });
    expect(await repositories.users.findById(userId(1))).toBeNull();
    expect(await repositories.users.findById(userId(2))).toEqual(guest(2));
  });
});

describe("misuse and failures", () => {
  it("refuses to be used after it ended", async () => {
    let leaked: Scope | undefined;
    await direct.run(async (scope) => {
      leaked = scope;
    });
    const scope = unwrap({ ok: true, value: leaked });
    expect(() => note(scope)).toThrow("already ended");
    await expect(countUsers(scope)).rejects.toThrow("already ended");
  });

  it("refuses to commit while a call is running", async () => {
    let pending: Promise<unknown> | undefined;
    const run = direct.run(async (scope) => {
      note(scope);
      pending = countUsers(scope);
    });
    await expect(run).rejects.toThrow("before its calls had finished");
    await pending;
    expect(await repositories.users.findById(userId(9))).toBeNull();
    expect((await direct.run(countUsers))?.n).toBe(0);
  });

  it("refuses to delete by a part of the primary key", async () => {
    const run = direct.run(async (scope) => {
      scope.remove(saves, { userId: userId(1) });
    });
    await expect(run).rejects.toThrow("primary key of saves is incomplete");
  });

  it("reports a broken reference as a failure of the database and writes nothing", async () => {
    unwrapVoid(await repositories.users.insert(guest(1)));
    const run = unitsOfWork.bookmark.run(async (tx) => {
      unwrap(await tx.stores.save(publishedStore(1), null));
      unwrapVoid(await tx.saves.insert(save(1, 2)));
    });
    expect(await errorOf(run)).toSatisfy(isSystemErrorWith("DATABASE_ERROR"));
    expect(await repositories.stores.findById(storeId(1))).toBeNull();
  });

  it("reports a value that can't be written at once, and not as Conflict", async () => {
    let calls = 0;
    const run = direct.run(async (scope) => {
      calls += 1;
      scope.put(users, { ...row(1), createdAt: new Date(Number.NaN) });
    });
    expect(await errorOf(run)).toSatisfy(isSystemErrorWith("DATABASE_ERROR"));
    expect(calls).toBe(1);
  });

  it("lets writes that refer to each other go in any order", async () => {
    await direct.run(async (scope) => {
      scope.put(saves, {
        userId: userId(1),
        storeId: storeId(1),
        savedAt: guest(1).createdAt,
        visits: [],
      });
      unwrap(await createStoreRepository(scope).save(draftStore(1), null));
      unwrapVoid(await createUserRepository(scope).insert(guest(1)));
    });
    expect(await repositories.saves.find(userId(1), storeId(1))).toEqual(
      save(1, 1),
    );
  });

  it("does not keep the token of a login link in an error message", async () => {
    await repositories.loginLinks.insert(loginLink("h1"));
    await execute("ALTER TABLE login_links RENAME TO moved");
    const error = await errorOf(
      repositories.loginLinks.find(loginLink("h1").tokenHash),
    );
    await execute("ALTER TABLE moved RENAME TO login_links");
    expect(error).toSatisfy(isSystemErrorWith("DATABASE_ERROR"));
    expect(String((error as Error).message)).not.toContain("h1");
  });
});

describe("stored data", () => {
  it.each([
    ["an account without a role", "'a@example.com', NULL"],
    ["a guest with a role", "NULL, 'admin'"],
    ["an unknown role", "'a@example.com', 'owner'"],
  ])("refuses %s", async (_, values) => {
    await expect(
      execute(`INSERT INTO users VALUES ('x', ${values}, 0)`),
    ).rejects.toThrow("CHECK");
  });

  const user = () => repositories.users.findById(userId(1));
  const store = () => repositories.stores.findById(storeId(1));
  const storedSave = () => repositories.saves.find(userId(1), storeId(1));
  const storedReport = () => repositories.reports.findById(reportId(1));
  const storedSurvey = () => repositories.surveys.findById(surveyId(1));
  const link = () => repositories.loginLinks.find(loginLink("h1").tokenHash);

  const links = (...given: StoreLink[]) => `links = '${JSON.stringify(given)}'`;
  const own = instagram("store1");
  const owned = `owner_provider = 'instagram', owner_account_id = '1'`;
  const visits = (...ids: string[]) =>
    `visits = '${JSON.stringify(ids.map((id) => ({ id, visitedAt: 0 })))}'`;
  const merged = `UPDATE stores SET kind = 'merged', status = NULL, review = NULL, name = NULL, search_name = NULL,
    address = NULL, lat = NULL, lng = NULL, category = NULL, links = NULL, favored = NULL, created_at = NULL`;

  const seed = async () => {
    unwrapVoid(await repositories.users.insert(member(1, "a@example.com")));
    unwrap(await repositories.stores.save(publishedStore(1), null));
    unwrapVoid(await repositories.saves.insert(save(1, 1)));
    await repositories.reports.insert(report(1, 1));
    await repositories.surveys.insert(survey(1));
    await repositories.loginLinks.insert(loginLink("h1"));
  };

  it.each<[string, string, () => Promise<unknown>]>([
    ["an email", "UPDATE users SET email = 'broken'", user],
    [
      "an email in upper case",
      "UPDATE users SET email = 'A@example.com'",
      user,
    ],
    ["the email of a login link", "UPDATE login_links SET email = ''", link],
    ["an empty name", "UPDATE stores SET name = ''", store],
    ["whitespace around a name", "UPDATE stores SET name = ' Luna'", store],
    [
      "the search name of another name",
      "UPDATE stores SET search_name = 'x'",
      store,
    ],
    ["a missing name", "UPDATE stores SET name = NULL", store],
    [
      "the status of another form",
      "UPDATE stores SET status = 'rejected'",
      store,
    ],
    [
      "a review of a closed store",
      "UPDATE stores SET status = 'closed'",
      store,
    ],
    ["a latitude", "UPDATE stores SET lat = 91", store],
    [
      "a location without an address",
      "UPDATE stores SET address = NULL",
      store,
    ],
    ["an empty bio", "UPDATE stores SET bio = ''", store],
    [
      "a bio of 1001 characters",
      `UPDATE stores SET bio = '${"a".repeat(1001)}'`,
      store,
    ],
    ["an empty place reference", "UPDATE stores SET place_ref = ''", store],
    ["the version of a store", "UPDATE stores SET version = 0", store],
    ["no links", "UPDATE stores SET links = '[]'", store],
    ["a kind of link", `UPDATE stores SET links = '[{"kind":"fax"}]'`, store],
    ["links that are not JSON", "UPDATE stores SET links = '['", store],
    [
      "two links with one key",
      `UPDATE stores SET ${links(own, website("a.example"), own)}`,
      store,
    ],
    [
      "a link with the key of another account",
      `UPDATE stores SET ${links({ ...own, key: linkKey("instagram:b") })}`,
      store,
    ],
    [
      "an owner whose link the store does not have",
      `UPDATE stores SET ${owned}, owner_link_key = 'instagram:other'`,
      store,
    ],
    [
      "an owner of another kind of link",
      `UPDATE stores SET ${links(own, website("a.example"))}, ${owned}, owner_link_key = 'website:a.example'`,
      store,
    ],
    [
      "an owner whose account is empty",
      `UPDATE stores SET owner_provider = 'instagram', owner_account_id = '', owner_link_key = '${own.key}'`,
      store,
    ],
    ["an owner without a link", `UPDATE stores SET ${owned}`, store],
    [
      "an owner of an unreviewed store",
      `UPDATE stores SET ${owned}, owner_link_key = '${own.key}', review = 'awaitingReview'`,
      store,
    ],
    ["a photo without an owner", "UPDATE stores SET photo_key = 'p'", store],
    ["a store merged into itself", `${merged}, merged_into = id`, store],
    ["a store merged into nothing", merged, store],
    [
      "a merged store with links",
      `UPDATE stores SET kind = 'merged', merged_into = 'x'`,
      store,
    ],
    ["a visit", `UPDATE saves SET visits = '[{"id":"v1"}]'`, storedSave],
    ["an empty visit id", `UPDATE saves SET ${visits("")}`, storedSave],
    [
      "two visits with one id",
      `UPDATE saves SET ${visits("v", "v")}`,
      storedSave,
    ],
    ["an empty memo", "UPDATE saves SET memo = ''", storedSave],
    ["the version of a report", "UPDATE reports SET version = 0", storedReport],
    ["the version of a survey", "UPDATE surveys SET version = 0", storedSurvey],
    ["a radius", "UPDATE surveys SET radius_meters = 99", storedSurvey],
    [
      "the progress of an ended survey",
      "UPDATE surveys SET status = 'completed', page_token = 'p'",
      storedSurvey,
    ],
  ])("reports %s", async (_, change, read) => {
    await seed();
    expect(await read()).not.toBeNull();
    await execute(change);
    expect(await errorOf(read())).toSatisfy(
      isSystemErrorWith("DATA_INTEGRITY_ERROR"),
    );
  });

  it("accepts a bio of 1000 characters and a store that is merged", async () => {
    await seed();
    await execute(`UPDATE stores SET bio = '${"𠮷".repeat(1000)}'`);
    expect(await store()).toMatchObject({ profile: { iconKey: null } });
    await execute(`${merged}, bio = NULL, merged_into = 'x'`);
    expect(await store()).toEqual({
      kind: "merged",
      id: storeId(1),
      mergedInto: "x",
      version: 1,
    });
  });

  it("reports a list whose JSON is broken", async () => {
    await seed();
    await execute("UPDATE saves SET visits = '['");
    expect(await errorOf(repositories.saves.listByUser(userId(1)))).toSatisfy(
      isSystemErrorWith("DATA_INTEGRITY_ERROR"),
    );
  });
});
