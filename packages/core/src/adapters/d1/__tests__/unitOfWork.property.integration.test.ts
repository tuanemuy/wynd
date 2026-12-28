import { env } from "cloudflare:test";
import type { Save } from "@repo/core/domain/bookmark/entity";
import type { BookmarkTx } from "@repo/core/domain/bookmark/transaction";
import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import {
  ERROR,
  memo,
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

const steps = fc.array(
  fc.record({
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
  }),
  { maxLength: 6 },
);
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
});
