import { env } from "cloudflare:test";
import { isDeepStrictEqual } from "node:util";
import type { D1Database } from "@cloudflare/workers-types";
import type { User } from "@repo/core/domain/account/entity";
import type { Save } from "@repo/core/domain/bookmark/entity";
import type { BookmarkTx } from "@repo/core/domain/bookmark/transaction";
import type { Store } from "@repo/core/domain/store/entity";
import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { createD1UnitsOfWork } from "../persistence";
import { createStoreRepository } from "../repositories/storeRepository";
import { createUserRepository } from "../repositories/userRepository";
import type { Scope } from "../scope";
import { createUnitOfWork } from "../unitOfWork";
import {
  ERROR,
  I1,
  instagram,
  LISTED,
  member,
  memo,
  ownership,
  publishedStore,
  repositories,
  save,
  seedUsersAndStores,
  storeId,
  unitsOfWork,
  userId,
  visit,
} from "./fixtures";

type Step = Readonly<{
  kind: "insert" | "update" | "delete" | "find" | "listByUser" | "countByStore";
  save: Save;
}>;
type Work = Readonly<{ steps: readonly Step[]; throws: boolean }>;
type Model = ReadonlyMap<string, Save>;

const numRuns = Number(process.env.FC_NUM_RUNS);

const step: fc.Arbitrary<Step> = fc.record({
  kind: fc.constantFrom<Step["kind"]>(
    "insert",
    "update",
    "delete",
    "find",
    "listByUser",
    "countByStore",
  ),
  save: fc
    .record({
      user: fc.integer({ min: 1, max: 2 }),
      store: fc.integer({ min: 1, max: 2 }),
      savedAt: fc.integer({ min: 0, max: 2 }).map((ms) => new Date(ms)),
      visits: fc.constantFrom([], [visit("v1", "11:00")]),
      memo: fc.constantFrom(null, memo("A"), memo("B")),
    })
    .map(({ user, store, ...rest }) => save(user, store, rest)),
});
const steps = fc.array(step, { maxLength: 6 });
const work: fc.Arbitrary<Work> = fc.record({ steps, throws: fc.boolean() });

const keyOf = (each: Save) => `${each.userId} ${each.storeId}`;

/** What a step returns, and what it leaves behind, by the contract. */
function expected(model: Model, { kind, save }: Step): [unknown, Model] {
  const key = keyOf(save);
  const all = [...model.values()];
  switch (kind) {
    case "insert":
      return model.has(key)
        ? [{ ok: false, error: { kind: "AlreadySaved" } }, model]
        : [{ ok: true }, new Map(model).set(key, save)];
    case "update":
      return model.has(key)
        ? [{ ok: true }, new Map(model).set(key, save)]
        : [{ ok: false, error: { kind: "NotSaved" } }, model];
    case "delete":
      return [
        model.has(key),
        new Map([...model].filter(([each]) => each !== key)),
      ];
    case "find":
      return [model.get(key) ?? null, model];
    case "listByUser":
      return [
        all
          .filter((each) => each.userId === save.userId)
          .sort(
            (a, b) =>
              b.savedAt.getTime() - a.savedAt.getTime() ||
              (a.storeId < b.storeId ? -1 : 1),
          ),
        model,
      ];
    case "countByStore": {
      const here = all.filter((each) => each.storeId === save.storeId);
      const visited = here.filter((each) => each.visits.length > 0).length;
      return [{ saved: here.length, visited }, model];
    }
  }
}

function runModel(before: Model, { steps, throws }: Work): [unknown, Model] {
  const results: unknown[] = [];
  let model = before;
  for (const step of steps) {
    const [result, next] = expected(model, step);
    results.push(result);
    model = next;
  }
  return throws ? ["thrown", before] : [results, model];
}

function call({ saves }: BookmarkTx, { kind, save }: Step): Promise<unknown> {
  switch (kind) {
    case "insert":
    case "update":
      return saves[kind](save);
    case "delete":
    case "find":
      return saves[kind](save.userId, save.storeId);
    case "listByUser":
      return saves.listByUser(save.userId);
    case "countByStore":
      return saves.countByStore(save.storeId);
  }
}

const runWork = ({ steps, throws }: Work): Promise<unknown> =>
  unitsOfWork.bookmark
    .run(async (tx) => {
      const results: unknown[] = [];
      for (const step of steps) results.push(await call(tx, step));
      if (throws) throw ERROR;
      return results;
    })
    .catch((error: unknown) => {
      if (error === ERROR) return "thrown";
      throw error;
    });

async function stored(): Promise<Model> {
  const model = new Map<string, Save>();
  for (const user of [1, 2]) {
    for (const store of [1, 2]) {
      const found = await repositories.saves.find(userId(user), storeId(store));
      if (found) model.set(keyOf(found), found);
    }
  }
  return model;
}

/** Calls that are made at once: each lane awaits its own calls only. */
type Lanes<S> = readonly (readonly S[])[];

/**
 * The states that the lanes can leave behind when each call takes effect as a
 * whole, and returned what it did. It is empty when no order explains that.
 */
function explain<M, S>(
  model: M,
  lanes: Lanes<S>,
  results: Lanes<unknown>,
  apply: (model: M, step: S) => [unknown, M],
): M[] {
  if (lanes.every((lane) => lane.length === 0)) return [model];
  return lanes.flatMap((lane, i) => {
    const [step] = lane;
    if (step === undefined) return [];
    const [result, next] = apply(model, step);
    if (!isDeepStrictEqual(plain(result), plain(results[i]?.[0]))) return [];
    const rest = <T>(all: readonly (readonly T[])[]) =>
      all.map((each, j) => (j === i ? each.slice(1) : each));
    return explain(next, rest(lanes), rest(results), apply);
  });
}

const runLanes = <S>(
  lanes: Lanes<S>,
  each: (step: S) => Promise<unknown>,
): Promise<unknown[][]> =>
  Promise.all(
    lanes.map(async (lane) => {
      const results: unknown[] = [];
      for (const step of lane) results.push(await each(step));
      return results;
    }),
  );

const lanesOf = <S>(step: fc.Arbitrary<S>): fc.Arbitrary<Lanes<S>> =>
  fc.array(fc.array(step, { minLength: 1, maxLength: 3 }), {
    minLength: 2,
    maxLength: 3,
  });

/** The database, whose answers arrive in the order that the scheduler picks. */
const answeringBy = (scheduler: fc.Scheduler): D1Database =>
  ({
    prepare: (query: string) => ({
      bind: (...values: unknown[]) => {
        const statement = env.DB.prepare(query).bind(...values);
        const raw = statement.raw.bind(statement);
        return Object.assign(statement, {
          raw: () => scheduler.schedule(raw()),
        });
      },
    }),
    batch: (statements: Parameters<D1Database["batch"]>[0]) =>
      env.DB.batch(statements),
  }) as unknown as D1Database;

type UniqueStep =
  | Readonly<{ kind: "insertUser"; user: User }>
  | Readonly<{ kind: "deleteUser" | "findUser"; user: User }>
  | Readonly<{ kind: "saveStore"; store: Store; expected: number | null }>
  | Readonly<{ kind: "findStore"; store: Store }>;
type UniqueModel = Readonly<{
  users: ReadonlyMap<string, User>;
  stores: ReadonlyMap<string, Store>;
}>;

const few = fc.integer({ min: 1, max: 2 });
const user = fc
  .tuple(few, few)
  .map(([n, address]) => member(n, `u${address}@example.com`));
const store = fc.tuple(few, few, fc.boolean()).map(([n, account, owned]) =>
  publishedStore(
    n,
    "Luna",
    { links: [instagram(`a${account}`)] },
    owned
      ? {
          status: { kind: "listed", review: "settled" },
          ownership: ownership(`a${account}`, I1),
        }
      : LISTED,
  ),
);
const userStep: fc.Arbitrary<UniqueStep> = fc.record({
  kind: fc.constantFrom("insertUser", "deleteUser", "findUser"),
  user,
});
const storeStep: fc.Arbitrary<UniqueStep> = fc.oneof(
  {
    weight: 4,
    arbitrary: fc.record({
      kind: fc.constant("saveStore"),
      store,
      expected: fc.constantFrom(null, 1, 2),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({ kind: fc.constant("findStore"), store }),
  },
);

const failed = (kind: string, details = {}) => ({
  ok: false,
  error: { kind, ...details },
});

function expectedUnique(
  model: UniqueModel,
  step: UniqueStep,
): [unknown, UniqueModel] {
  const { users, stores } = model;
  switch (step.kind) {
    case "insertUser": {
      const { user } = step;
      if (users.has(user.id)) return [failed("DuplicateId"), model];
      const taken = [...users.values()].some(
        (each) => plain(each).email === plain(user).email,
      );
      return taken
        ? [failed("EmailConflict"), model]
        : [
            { ok: true },
            { ...model, users: new Map(users).set(user.id, user) },
          ];
    }
    case "deleteUser":
      return [
        users.has(step.user.id),
        {
          ...model,
          users: new Map([...users].filter(([id]) => id !== step.user.id)),
        },
      ];
    case "findUser":
      return [users.get(step.user.id) ?? null, model];
    case "findStore":
      return [stores.get(step.store.id) ?? null, model];
    case "saveStore": {
      const { store, expected } = step;
      const current = stores.get(store.id);
      if (expected === null && current) return [failed("DuplicateId"), model];
      if (expected !== null && !current) return [failed("NotFound"), model];
      if (expected !== null && current?.version !== expected) {
        return [failed("VersionConflict"), model];
      }
      const { links, ownership } = plain(store);
      const other = [...stores.values()].find((each) => each.id !== store.id);
      const held = other && plain(other);
      if (held?.links[0].key === links[0].key) {
        return [failed("LinkConflict", { storeId: held.id }), model];
      }
      if (ownership && held?.ownership) {
        return [failed("OwnerConflict", { storeId: held.id }), model];
      }
      const saved = { ...store, version: (expected ?? 0) + 1 };
      return [
        { ok: true, value: saved },
        { ...model, stores: new Map(stores).set(store.id, saved) },
      ];
    }
  }
}

const createUniqueTx = (scope: Scope) => ({
  users: createUserRepository(scope),
  stores: createStoreRepository(scope),
});

function callUnique(
  { users, stores }: ReturnType<typeof createUniqueTx>,
  step: UniqueStep,
): Promise<unknown> {
  switch (step.kind) {
    case "insertUser":
      return users.insert(step.user);
    case "deleteUser":
      return users.delete(step.user.id);
    case "findUser":
      return users.findById(step.user.id);
    case "saveStore":
      return stores.save(step.store, step.expected);
    case "findStore":
      return stores.findById(step.store.id);
  }
}

async function storedUnique(): Promise<UniqueModel> {
  const users = new Map<string, User>();
  const stores = new Map<string, Store>();
  for (const n of [1, 2]) {
    const user = await repositories.users.findById(userId(n));
    if (user) users.set(user.id, user);
    const store = await repositories.stores.findById(storeId(n));
    if (store) stores.set(store.id, store);
  }
  return { users, stores };
}

const plain = (value: unknown) => JSON.parse(JSON.stringify(value));

describe("UnitOfWork", () => {
  beforeEach(seedUsersAndStores);

  const clear = async () => {
    await env.DB.prepare("DELETE FROM saves").run();
  };

  it("behaves like a map, one scope after another", async () => {
    await fc.assert(
      fc
        .asyncProperty(fc.array(work, { maxLength: 4 }), async (works) => {
          let model: Model = new Map();
          for (const each of works) {
            const [result, next] = runModel(model, each);
            expect(plain(await runWork(each))).toEqual(plain(result));
            model = next;
            expect(await stored()).toEqual(model);
          }
        })
        .beforeEach(clear),
      { numRuns },
    );
  });

  it("gives two scopes at once the outcome of one order or the other", async () => {
    await fc.assert(
      fc
        .asyncProperty(steps, work, work, async (before, a, b) => {
          const start = { steps: before, throws: false };
          await runWork(start);
          const [, model] = runModel(new Map(), start);

          const [resultA, resultB] = await Promise.all([
            runWork(a),
            runWork(b),
          ]);
          const actual = plain([resultA, resultB, [...(await stored())]]);

          const [firstA, afterA] = runModel(model, a);
          const [secondB, afterAB] = runModel(afterA, b);
          const [firstB, afterB] = runModel(model, b);
          const [secondA, afterBA] = runModel(afterB, a);
          const sorted = (each: Model) =>
            [...each].sort(([x], [y]) => (x < y ? -1 : 1));
          expect([
            plain([firstA, secondB, sorted(afterAB)]),
            plain([secondA, firstB, sorted(afterBA)]),
          ]).toContainEqual(actual);
        })
        .beforeEach(clear),
      { numRuns },
    );
  });

  /** `run` through a database whose answers come in any order. */
  const lanesOfSaves = async (scheduler: fc.Scheduler, lanes: Lanes<Step>) => {
    let calls = 0;
    const units = createD1UnitsOfWork(answeringBy(scheduler));
    const results = await scheduler.waitFor(
      units.bookmark.run((tx) => {
        calls += 1;
        return runLanes(lanes, (each) => call(tx, each));
      }),
    );
    return { calls, results };
  };

  it("commits calls made at once as if one came after another, in any order of answers", async () => {
    await fc.assert(
      fc
        .asyncProperty(
          steps,
          lanesOf(step),
          fc.scheduler(),
          async (before, lanes, scheduler) => {
            const start = { steps: before, throws: false };
            await runWork(start);
            const [, model] = runModel(new Map(), start);

            const { calls, results } = await lanesOfSaves(scheduler, lanes);
            expect(calls).toBe(1);
            expect(explain(model, lanes, results, expected)).toContainEqual(
              await stored(),
            );
          },
        )
        .beforeEach(clear),
      { numRuns },
    );
  });

  it("does the same for calls that compete for a unique value", async () => {
    await fc.assert(
      fc
        .asyncProperty(
          fc.oneof(
            fc.tuple(fc.array(userStep, { maxLength: 2 }), lanesOf(userStep)),
            fc.tuple(fc.array(storeStep, { maxLength: 2 }), lanesOf(storeStep)),
          ),
          fc.scheduler(),
          async ([before, lanes], scheduler) => {
            let model: UniqueModel = { users: new Map(), stores: new Map() };
            for (const each of before) {
              await callUnique(repositories, each);
              [, model] = expectedUnique(model, each);
            }

            let calls = 0;
            const uow = createUnitOfWork(
              answeringBy(scheduler),
              createUniqueTx,
            );
            const results = await scheduler.waitFor(
              uow.run((tx) => {
                calls += 1;
                return runLanes(lanes, (each) => callUnique(tx, each));
              }),
            );
            expect(calls).toBe(1);
            expect(
              explain(model, lanes, results, expectedUnique),
            ).toContainEqual(await storedUnique());
          },
        )
        .beforeEach(async () => {
          await env.DB.batch(
            ["saves", "store_links", "stores", "users"].map((name) =>
              env.DB.prepare(`DELETE FROM ${name}`),
            ),
          );
        }),
      { numRuns },
    );
  });

  it("gives two scopes that make calls at once the outcome of one order or the other", async () => {
    await fc.assert(
      fc
        .asyncProperty(
          lanesOf(step),
          lanesOf(step),
          fc.scheduler(),
          fc.scheduler(),
          async (a, b, schedulerA, schedulerB) => {
            const [inA, inB] = await Promise.all([
              lanesOfSaves(schedulerA, a),
              lanesOfSaves(schedulerB, b),
            ]);
            const thenB = explain(new Map(), a, inA.results, expected).flatMap(
              (model) => explain(model, b, inB.results, expected),
            );
            const thenA = explain(new Map(), b, inB.results, expected).flatMap(
              (model) => explain(model, a, inA.results, expected),
            );
            expect([...thenB, ...thenA]).toContainEqual(await stored());
          },
        )
        .beforeEach(clear),
      { numRuns },
    );
  });
});
