import { env } from "cloudflare:test";
import {
  AWAITING_REVIEW,
  addStore,
  draftStore,
  guest,
  instagram,
  linkKey,
  place,
  placeRef,
  point,
  publishedStore,
  repositories,
  save,
  storeName,
  survey,
  surveyId,
  unwrap,
  unwrapVoid,
  WITHDRAWN,
  website,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { createSampleLinkProfileSource } from "@repo/core/adapters/sample/linkProfileSource";
import {
  Conflict,
  type UnitOfWork,
} from "@repo/core/domain/shared/ports/unitOfWork";
import type {
  PlaceMatch,
  PlacePage,
} from "@repo/core/domain/store/ports/placeDirectory";
import { Address, StoreProfile } from "@repo/core/domain/store/valueObject";
import type { Survey, SurveyStatus } from "@repo/core/domain/survey/entity";
import type { SurveyTx } from "@repo/core/domain/survey/transaction";
import { err, ok } from "@repo/core/lib/result";
import { describe, expect, it, vi } from "vitest";
import { A1 } from "../../__tests__/actors";
import { container } from "../../__tests__/container";
import { createFakePlaceDirectory } from "../../__tests__/placeDirectory";
import { createContainer } from "../../di/serverCloudflare";
import type { Container } from "../../di/types";
import { cancelSurvey } from "../cancelSurvey";
import { MAX_STEPS, runSurveySteps } from "../runSurveySteps";

const { surveys, stores } = repositories;
const S = surveyId(1);
const NOW = new Date("2026-12-05T10:01:00Z");
const KISSA = "https://www.instagram.com/kissa_tsuki/";
const SITE = "https://kissa-tsuki.example.jp/";
const TEL = "tel:0312345678";
const KISSA_KEY = linkKey("instagram:kissa_tsuki");
const HANAYA_KEY = linkKey("instagram:hanaya_mori");
const SITE_KEY = linkKey("website:kissa-tsuki.example.jp");

const P1_PLACE = {
  address: unwrap(Address.parse("東京都渋谷区神宮前1-2-3")),
  location: point(35.6702, 139.7027),
};
const candidate = (
  ref: string,
  links: readonly string[],
  overrides: Partial<PlaceMatch> = {},
): PlaceMatch => ({
  placeRef: placeRef(ref),
  name: storeName(ref),
  place: P1_PLACE,
  categoryHint: null,
  links,
  ...overrides,
});
const P1 = (links: readonly string[] = [KISSA]) =>
  candidate("pr-1", links, {
    name: storeName("喫茶ツキ"),
    categoryHint: "cafe",
  });
const P3 = candidate("pr-3", ["https://www.instagram.com/hanaya_mori/"]);

type Pages = Readonly<Record<string, PlacePage>>;
const pageOf = (
  places: readonly PlaceMatch[],
  nextPageToken: string | null = "pg-2",
): PlacePage => ({ places, nextPageToken });
const directoryOf = (pages: Pages) => {
  const searchArea = vi.fn<Container["places"]["searchArea"]>(
    async (_, token) => {
      const page = pages[token ?? "first"];
      return page ? ok(page) : err({ kind: "DirectoryUnavailable" });
    },
  );
  return { ...createFakePlaceDirectory([]), searchArea };
};

/** Knows the given accounts as professional ones. */
const world = (pages: Pages, professional: readonly string[] = []) => ({
  ...container,
  clock: { now: () => NOW },
  profiles: createSampleLinkProfileSource(
    Object.fromEntries(
      professional.map((handle) => [
        handle,
        { displayName: "Kissa", bio: null, iconUrl: null },
      ]),
    ),
  ),
  places: directoryOf(pages),
});
const run = (used: Container) => runSurveySteps({ container: used });

const running = (pageToken: string | null): SurveyStatus => ({
  kind: "running",
  pageToken,
});
async function addSurvey(
  version = 5,
  status = running("pg-1"),
  n = 1,
): Promise<Survey> {
  const added = survey(n, { status });
  await surveys.insert(added);
  for (let stored = 1; stored < version; stored += 1) {
    unwrap(await surveys.save(added, stored));
  }
  return { ...added, version };
}
const stateOf = async (n = 1) => {
  const found = await surveys.findById(surveyId(n));
  return found && { status: found.status, version: found.version };
};
const ON_PAGE_2 = { status: running("pg-2"), version: 6 };

/** Wraps the scope of each step. */
const withScope = (
  used: Container,
  wrap: (scope: UnitOfWork<SurveyTx>) => UnitOfWork<SurveyTx>,
): Container => ({
  ...used,
  unitsOfWork: { ...used.unitsOfWork, survey: wrap(used.unitsOfWork.survey) },
});
/** Lets `work` commit after the candidates are screened, before the scope. */
const beforeScope = (used: Container, work: () => Promise<unknown>) =>
  withScope(used, (scope) => ({
    run: async (step) => {
      await work();
      return scope.run(step);
    },
  }));
const countStores = async () => {
  const row = await env.DB.prepare(
    "SELECT count(*) AS count FROM stores",
  ).first<{ count: number }>();
  return row?.count;
};

describe("runSurveySteps", () => {
  it("TC-survey-runSurveySteps-01 makes stores of a page and goes on", async () => {
    const before = await addSurvey();
    const used = world({ "pg-1": pageOf([P1(), candidate("pr-2", [])]) });
    await run(used);
    expect(used.places.searchArea).toHaveBeenCalledExactlyOnceWith(
      before.area,
      "pg-1",
    );
    expect(await stateOf()).toEqual(ON_PAGE_2);
    expect(await stores.findByLinkKey(KISSA_KEY)).toMatchObject({
      name: "喫茶ツキ",
      createdAt: NOW,
    });
    expect(await countStores()).toBe(1);
  });

  it("TC-survey-runSurveySteps-02 completes on the last page", async () => {
    await addSurvey();
    await run(world({ "pg-1": pageOf([P1()], null) }));
    expect(await stateOf()).toEqual({
      status: { kind: "completed" },
      version: 6,
    });
    expect(await surveys.listRunning()).toEqual([]);
  });

  const three = [TEL, SITE, "https://www.instagram.com/Kissa_Tsuki/?hl=ja"];

  it("TC-survey-runSurveySteps-03 lists a store that no one knows yet", async () => {
    await addSurvey();
    await run(world({ "pg-1": pageOf([P1(three)]) }));
    const made = await stores.findByLinkKey(KISSA_KEY);
    expect(made).toMatchObject({
      name: "喫茶ツキ",
      placeRef: "pr-1",
      category: "cafe",
      place: P1_PLACE,
      favored: false,
      ...AWAITING_REVIEW,
    });
    expect(made?.links.map(({ key }) => key)).toEqual([KISSA_KEY, SITE_KEY]);
    expect(await countStores()).toBe(1);
  });

  it("TC-survey-runSurveySteps-04 lists the store of a professional account", async () => {
    await addSurvey();
    await run(world({ "pg-1": pageOf([P1(three)]) }, ["kissa_tsuki"]));
    expect(await stores.findByLinkKey(KISSA_KEY)).toMatchObject({
      favored: true,
      ...AWAITING_REVIEW,
    });
  });

  it("TC-survey-runSurveySteps-05 makes no store without a link", async () => {
    await addSurvey();
    await run(world({ "pg-1": pageOf([P1([TEL])]) }));
    expect(await countStores()).toBe(0);
    expect(await stateOf()).toEqual(ON_PAGE_2);
  });

  it("TC-survey-runSurveySteps-06 adds a link to the store of an earlier survey", async () => {
    await surveys.insert(survey(2, { status: { kind: "failed" } }));
    const X = await addStore(
      publishedStore(
        1,
        "喫茶ツキ",
        {
          place: P1_PLACE,
          links: [instagram("another")],
          placeRef: placeRef("pr-1"),
        },
        AWAITING_REVIEW,
      ),
    );
    await addSurvey();
    await run(world({ "pg-1": pageOf([P1([SITE])]) }));
    expect(await countStores()).toBe(1);
    const extended = await stores.findByLinkKey(SITE_KEY);
    expect(extended).toMatchObject({ id: X.id, ...AWAITING_REVIEW });
    expect(extended?.links.map(({ key }) => key)).toEqual([
      "instagram:another",
      SITE_KEY,
    ]);
  });

  it("TC-survey-runSurveySteps-07 leaves a withdrawn store withdrawn", async () => {
    const W = publishedStore(
      1,
      "W",
      { links: [instagram("kissa_tsuki")], placeRef: null },
      WITHDRAWN,
    );
    await addStore(W);
    for (let version = 1; version < 4; version += 1)
      unwrap(await stores.save(W, version));
    await addSurvey();
    await run(world({ "pg-1": pageOf([candidate("pr-9", [KISSA])]) }));
    expect(await countStores()).toBe(1);
    expect(await stores.findById(W.id)).toMatchObject({
      ...WITHDRAWN,
      placeRef: "pr-9",
      version: 5,
    });
  });

  it("TC-survey-runSurveySteps-08 takes the store that was made meanwhile", async () => {
    await addSurvey();
    const Y = publishedStore(1, "Y", { links: [instagram("kissa_tsuki")] });
    await run(
      beforeScope(world({ "pg-1": pageOf([P1()]) }), () => addStore(Y)),
    );
    expect(await countStores()).toBe(1);
    expect((await stores.findByLinkKey(KISSA_KEY))?.id).toBe(Y.id);
  });

  it("TC-survey-runSurveySteps-09 fails when the search cannot be reached", async () => {
    const X1 = await addStore(publishedStore(1, "X1"));
    await addSurvey(6, running("pg-3"));
    await run(world({}));
    expect(await stateOf()).toEqual({ status: { kind: "failed" }, version: 7 });
    expect(await stores.findById(X1.id)).toEqual(X1);
  });

  it("TC-survey-runSurveySteps-10 writes nothing once it was stopped", async () => {
    await addSurvey();
    const used = beforeScope(world({ "pg-1": pageOf([P1(), P3]) }), () =>
      cancelSurvey({ container, input: { admin: A1, surveyId: S } }),
    );
    await run(used);
    expect(await stores.findByLinkKey(KISSA_KEY)).toBeNull();
    expect(await stores.findByLinkKey(HANAYA_KEY)).toBeNull();
    expect(await stateOf()).toEqual({
      status: { kind: "cancelled" },
      version: 6,
    });
  });

  it("TC-survey-runSurveySteps-11 writes a page once in two runs", async () => {
    await addSurvey();
    const pages = { "pg-1": pageOf([P1()]) };
    // The later run is about to write when the earlier one is done.
    await run(beforeScope(world(pages), () => run(world(pages))));
    expect(await countStores()).toBe(1);
    expect(await stateOf()).toEqual(ON_PAGE_2);
  });

  it("writes a page once however two runs overlap", async () => {
    await addSurvey();
    const pages = { "pg-1": pageOf([P1(), P3]) };
    await Promise.all([
      run(world(pages)),
      run(world(pages)),
      run(world(pages)),
    ]);
    expect(await countStores()).toBe(2);
    expect(await stateOf()).toEqual(ON_PAGE_2);
  });

  it("TC-survey-runSurveySteps-12 repeats a page that was cut off", async () => {
    await addSurvey();
    const used = world({ "pg-1": pageOf([P1(), P3]) });
    const cutOff = withScope(used, (scope) => ({
      run: (step) =>
        scope.run((tx) =>
          step({
            ...tx,
            surveys: {
              ...tx.surveys,
              save: async () => {
                expect(await tx.stores.findByLinkKey(KISSA_KEY)).not.toBeNull();
                throw new Error("cut off");
              },
            },
          }),
        ),
    }));
    await expect(run(cutOff)).rejects.toThrow("1 steps failed");
    expect(await stores.findByLinkKey(KISSA_KEY)).toBeNull();
    expect(await stateOf()).toEqual({ status: running("pg-1"), version: 5 });

    await run(used);
    expect(await stores.findByLinkKey(KISSA_KEY)).not.toBeNull();
    expect(await stores.findByLinkKey(HANAYA_KEY)).not.toBeNull();
    expect(await countStores()).toBe(2);
    expect(await stateOf()).toEqual(ON_PAGE_2);
  });

  it("TC-survey-runSurveySteps-13 searches nothing without a running survey", async () => {
    await surveys.insert(survey(1, { status: { kind: "cancelled" } }));
    await surveys.insert(survey(2, { status: { kind: "failed" } }));
    const used = world({});
    await run(used);
    expect(used.places.searchArea).not.toHaveBeenCalled();
    expect(await stateOf(1)).toEqual({
      status: { kind: "cancelled" },
      version: 1,
    });
    expect(await stateOf(2)).toEqual({
      status: { kind: "failed" },
      version: 1,
    });
  });

  it("TC-survey-runSurveySteps-14 makes one store of two places with one link", async () => {
    await addSurvey();
    const P4 = candidate("pr-4", ["https://instagram.com/Kissa_Tsuki"]);
    await run(world({ "pg-1": pageOf([P1(), P4]) }));
    expect(await countStores()).toBe(1);
    expect(await stores.findByLinkKey(KISSA_KEY)).toMatchObject({
      name: "喫茶ツキ",
      placeRef: "pr-1",
    });
  });

  it("TC-survey-runSurveySteps-15 leaves each link with the store that has it", async () => {
    await addSurvey();
    await run(
      world({
        "pg-1": pageOf([
          candidate("pr-5", [KISSA]),
          candidate("pr-6", [SITE]),
          candidate("pr-7", [KISSA, SITE]),
        ]),
      }),
    );
    expect(await countStores()).toBe(2);
    const X5 = await stores.findByLinkKey(KISSA_KEY);
    const X6 = await stores.findByLinkKey(SITE_KEY);
    expect(X5).toMatchObject({ placeRef: "pr-5" });
    expect(X5?.links.map(({ key }) => key)).toEqual([KISSA_KEY]);
    expect(X6).toMatchObject({ placeRef: "pr-6" });
    expect(X6?.links.map(({ key }) => key)).toEqual([SITE_KEY]);
    expect(await stateOf()).toEqual(ON_PAGE_2);
  });

  it("TC-survey-runSurveySteps-16 completes and lists a store that had no address", async () => {
    const W2 = await addStore(
      draftStore(
        2,
        { kind: "awaitingAddress" },
        {
          name: null,
          links: [instagram("no_place_shop")],
          placeRef: null,
          favored: false,
        },
      ),
    );
    await addSurvey();
    const P8 = candidate("pr-8", ["https://www.instagram.com/no_place_shop/"], {
      name: storeName("ノープレイス"),
      place: place(35.671, 139.703),
    });
    await run(world({ "pg-1": pageOf([P8]) }));
    expect(await countStores()).toBe(1);
    expect(await stores.findById(W2.id)).toMatchObject({
      name: "ノープレイス",
      place: P8.place,
      ...AWAITING_REVIEW,
    });
  });

  it("TC-survey-runSurveySteps-17 lists a store that one person saved", async () => {
    const W3 = await addStore(
      draftStore(
        3,
        { kind: "awaitingConfirmation", place: P1_PLACE },
        {
          name: storeName("喫茶ツキ"),
          links: [instagram("kissa_tsuki")],
          favored: false,
        },
      ),
    );
    unwrapVoid(await repositories.users.insert(guest(1)));
    unwrapVoid(await repositories.saves.insert(save(1, 3)));
    await addSurvey();
    await run(world({ "pg-1": pageOf([P1()]) }));
    expect(await countStores()).toBe(1);
    expect(await stores.findById(W3.id)).toMatchObject(AWAITING_REVIEW);
  });

  it("TC-survey-runSurveySteps-18 leaves a rejected store rejected", async () => {
    const R = await addStore(
      draftStore(
        4,
        { kind: "rejected", place: P1_PLACE },
        { name: storeName("喫茶ツキ"), links: [instagram("kissa_tsuki")] },
      ),
    );
    await addSurvey();
    await run(world({ "pg-1": pageOf([P1()]) }));
    expect(await countStores()).toBe(1);
    expect(await stores.findById(R.id)).toMatchObject({
      kind: "draft",
      status: R.status,
    });
  });

  it("TC-survey-cancelSurvey-05 is stopped after a step that came first", async () => {
    await addSurvey();
    const cancel = () =>
      cancelSurvey({ container, input: { admin: A1, surveyId: S } });
    const used = withScope(world({ "pg-1": pageOf([P1()]) }), (scope) => ({
      run: async (step) => {
        const result = await scope.run(step);
        expect(await cancel()).toEqual({ kind: "Cancelled" });
        return result;
      },
    }));
    await run(used);
    expect(await stateOf()).toEqual({
      status: { kind: "cancelled" },
      version: 7,
    });
  });

  it("keeps the order whichever of a step and a stop is first", async () => {
    await addSurvey();
    const [, stopped] = await Promise.all([
      run(world({ "pg-1": pageOf([P1()]) })),
      cancelSurvey({ container, input: { admin: A1, surveyId: S } }),
    ]);
    expect(stopped).toEqual({ kind: "Cancelled" });
    const made = await countStores();
    expect(await stateOf()).toEqual({
      status: { kind: "cancelled" },
      version: made === 1 ? 7 : 6,
    });
  });
});

describe("the runs of runSurveySteps", () => {
  const add = async (count: number) => {
    for (let n = 1; n <= count; n += 1) await addSurvey(1, running("pg-1"), n);
  };
  const movedOn = async () =>
    (await surveys.listRunning())
      .filter(({ version }) => version > 1)
      .map(({ id }) => id)
      .sort();

  it("goes on with the other surveys when one cannot", async () => {
    await add(3);
    const used = world({ "pg-1": pageOf([P1()]) });
    let calls = 0;
    const broken = beforeScope(used, async () => {
      calls += 1;
      if (calls === 1) throw new Error("down");
    });
    await expect(run(broken)).rejects.toThrow("1 steps failed");
    expect(await movedOn()).toHaveLength(2);
  });

  it("leaves a step that others got in the way of to the next run", async () => {
    await add(1);
    const warn = vi.fn();
    const used = {
      ...world({ "pg-1": pageOf([P1()]) }),
      logger: { ...container.logger, warn },
    };
    await run(
      beforeScope(used, async () => {
        throw new Conflict();
      }),
    );
    expect(warn).toHaveBeenCalledOnce();
    expect(await stateOf()).toEqual({ status: running("pg-1"), version: 1 });
    await run(used);
    expect(await stateOf()).toEqual({ status: running("pg-2"), version: 2 });
  });

  it("gets to every survey when there are more than a run takes on", async () => {
    const count = MAX_STEPS + 3;
    await add(count);
    const used = world({ "pg-1": pageOf([]), "pg-2": pageOf([]) });
    const at = (minute: number) => ({
      ...used,
      clock: { now: () => new Date(NOW.getTime() + minute * 60_000) },
    });
    await run(at(0));
    expect(await movedOn()).toHaveLength(MAX_STEPS);
    for (let minute = 1; minute < count; minute += 1) await run(at(minute));
    expect(await movedOn()).toHaveLength(count);
  });

  it("starts no further step after a minute, and the next run begins elsewhere", async () => {
    await add(3);
    const slow = (minute: number) => {
      const started = NOW.getTime() + minute * 60_000;
      let time = started;
      const used = world({ "pg-1": pageOf([]), "pg-2": pageOf([]) });
      const { searchArea } = used.places;
      return {
        ...used,
        clock: { now: () => new Date(time) },
        places: {
          ...used.places,
          searchArea: async (...args: Parameters<typeof searchArea>) => {
            time += 60_000;
            return searchArea(...args);
          },
        },
      };
    };
    await run(slow(0));
    expect(await movedOn()).toHaveLength(1);
    await run(slow(1));
    await run(slow(2));
    expect(await movedOn()).toHaveLength(3);
  });

  it("asks for few profiles at once", async () => {
    await add(1);
    let open = 0;
    let most = 0;
    const fetch = vi.fn(async () => {
      open += 1;
      most = Math.max(most, open);
      await new Promise((resolve) => setTimeout(resolve, 2));
      open -= 1;
      return ok(null);
    });
    const places = Array.from({ length: 20 }, (_, i) =>
      candidate(`q${i}`, [`https://instagram.com/q${i}`]),
    );
    await run({ ...world({ "pg-1": pageOf(places) }), profiles: { fetch } });
    expect(fetch).toHaveBeenCalledTimes(20);
    expect(most).toBe(5);
    expect(await countStores()).toBe(20);
  });

  it("stays within the queries and the size that D1 takes", async () => {
    let queries = 0;
    let bytes = 0;
    let parameters = 0;
    const counted = <T extends object>(statement: T): T =>
      new Proxy(statement, {
        get: (target, name) => {
          const value = Reflect.get(target, name);
          if (typeof value !== "function") return value;
          if (name === "bind") {
            return (...values: unknown[]) => {
              parameters = Math.max(parameters, values.length);
              for (const each of values)
                bytes = Math.max(bytes, String(each).length);
              return counted(value.apply(target, values));
            };
          }
          if (["raw", "all", "first", "run"].includes(String(name)))
            queries += 1;
          return value.bind(target);
        },
      });
    const DB = {
      prepare: (sql: string) => {
        expect(sql.length).toBeLessThan(100_000);
        return counted(env.DB.prepare(sql));
      },
      batch: (statements: Parameters<typeof env.DB.batch>[0]) => {
        queries += 1;
        return env.DB.batch(statements);
      },
    } as unknown as typeof env.DB;

    // Every survey has a full page of stores that are known by another link.
    for (let n = 1; n <= MAX_STEPS; n += 1) {
      await addSurvey(1, running(`page-${n}`), n);
    }
    const pages = Object.fromEntries(
      Array.from({ length: MAX_STEPS }, (_, n) => [
        `page-${n + 1}`,
        pageOf(
          Array.from({ length: 20 }, (_, i) =>
            candidate(`r${n}-${i}`, [
              `https://instagram.com/s${n}_${i}`,
              `https://s${n}-${i}.example`,
              `https://x.com/s${n}_${i}`,
            ]),
          ),
        ),
      ]),
    );
    for (let n = 0; n < MAX_STEPS; n += 1) {
      for (let i = 0; i < 20; i += 2) {
        await addStore(
          draftStore(
            1000 + n * 20 + i,
            { kind: "awaitingAddress" },
            { links: [website(`s${n}-${i}.example`)] },
          ),
        );
      }
    }
    const counting = createContainer({ ...env, DB });
    const started = performance.now();
    await run({
      ...world(pages),
      repositories: counting.repositories,
      unitsOfWork: counting.unitsOfWork,
    });
    const ms = performance.now() - started;
    expect(await countStores()).toBe(MAX_STEPS * 20);
    expect(queries).toBeLessThan(2000);
    expect(bytes).toBeLessThan(1_000_000);
    expect(parameters).toBeLessThanOrEqual(100);
    expect(ms).toBeLessThan(60_000);
  }, 60_000);
});

it("keeps an icon that a store took and leaves the rest to the cleanup", async () => {
  await addSurvey();
  const used = world({ "pg-1": pageOf([P1()]) });
  const putFromUrl = vi.fn(async () => ok("K1" as never));
  await run({
    ...used,
    profiles: {
      fetch: async () =>
        ok({
          displayName: null,
          bio: "喫茶",
          iconUrl: "https://cdn.example/i.png",
          professional: true,
        }),
    },
    images: { ...used.images, putFromUrl },
  });
  expect(await stores.findByLinkKey(KISSA_KEY)).toMatchObject({
    profile: unwrap(
      StoreProfile.create({ iconKey: "K1" as never, bio: "喫茶" }),
    ),
  });
});
