import { env } from "cloudflare:test";
import type { D1Database } from "@cloudflare/workers-types";
import { isSystemError } from "@repo/core/application/errors";
import { isConflict } from "@repo/core/domain/shared/ports/unitOfWork";
import { asc, count, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { createStoreRepository } from "../repositories/storeRepository";
import { createUserRepository } from "../repositories/userRepository";
import { saves, stores, users } from "../schema";
import type { Scope } from "../scope";
import { createRepository, createUnitOfWork } from "../unitOfWork";
import {
  draftStore,
  guest,
  loginLink,
  member,
  place,
  publishedStore,
  repositories,
  save,
  seedUsersAndStores,
  storeId,
  unitsOfWork,
  unwrap,
  unwrapVoid,
  userId,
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

describe("values", () => {
  it("reads, writes and compares rows larger than one parameter", async () => {
    const bio = 'あ"\\'.repeat(110_000);
    const large = [1, 2, 3].map((n) =>
      publishedStore(n, "Luna", { profile: { iconKey: null, bio } }),
    );
    for (const store of large) {
      unwrap(await repositories.stores.save(store, null));
    }
    await scopeOn(withValueLimit).run(async (scope) => {
      const rows = await scope.read((db) =>
        db.select().from(stores).orderBy(asc(stores.id)),
      );
      for (const each of rows) scope.put(stores, { ...each, version: 2 });
      const again = await scope.read((db) =>
        db.select().from(stores).orderBy(asc(stores.id)),
      );
      expect(again).toEqual(rows.map((each) => ({ ...each, version: 2 })));
    });
    expect(await repositories.stores.findById(storeId(3))).toEqual({
      ...large[2],
      version: 2,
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

  it.each([
    [
      "an email",
      "users",
      "email = 'broken'",
      () => repositories.users.findById(userId(1)),
    ],
    [
      "a name",
      "stores",
      "name = ''",
      () => repositories.stores.findById(storeId(1)),
    ],
    [
      "a status",
      "stores",
      "status = 'rejected'",
      () => repositories.stores.findById(storeId(1)),
    ],
    [
      "a latitude",
      "stores",
      "lat = 91",
      () => repositories.stores.findById(storeId(1)),
    ],
    [
      "a list of links",
      "stores",
      "links = '[]'",
      () => repositories.stores.findById(storeId(1)),
    ],
    [
      "a link",
      "stores",
      `links = '[{"kind":"fax"}]'`,
      () => repositories.stores.findById(storeId(1)),
    ],
    [
      "a visit",
      "saves",
      `visits = '[{"id":"v1"}]'`,
      () => repositories.saves.find(userId(1), storeId(1)),
    ],
    [
      "a memo",
      "saves",
      "memo = ''",
      () => repositories.saves.find(userId(1), storeId(1)),
    ],
  ])("reports %s that breaks the rules", async (_, table, change, read) => {
    unwrapVoid(await repositories.users.insert(member(1, "a@example.com")));
    unwrap(await repositories.stores.save(publishedStore(1), null));
    unwrapVoid(await repositories.saves.insert(save(1, 1)));
    await execute(`UPDATE ${table} SET ${change}`);
    expect(await errorOf(read())).toSatisfy(
      isSystemErrorWith("DATA_INTEGRITY_ERROR"),
    );
  });
});
