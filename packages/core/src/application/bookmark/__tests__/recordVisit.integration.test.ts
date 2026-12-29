import {
  AWAITING_REVIEW,
  draftStore,
  mergedStore,
  place,
  publishedStore,
  repositories,
  save,
  storeId,
  userId,
  WITHDRAWN,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { describe, expect, it } from "vitest";
import { recordVisit } from "../recordVisit";
import {
  change,
  container,
  counts,
  find,
  S1,
  seed,
  seedGoneGuest,
  TERRACE,
  U1,
  V1,
  V2,
  visitAt,
} from "./records";

const NOW = "2026-05-02T12:00Z";
const run = (id: string = V1, user = U1, now = NOW) =>
  recordVisit({
    container: container(now, id),
    input: { userId: user, storeId: S1 },
  });

describe("recordVisit", () => {
  it("TC-bookmark-recordVisit-01 records the first visit and keeps the memo", async () => {
    const saved = save(1, 1, { memo: TERRACE });
    await seed([publishedStore(1)], [saved, save(2, 1)]);
    expect(await run()).toEqual({
      kind: "Visited",
      visitId: V1,
      newlySaved: false,
    });
    expect(await find()).toEqual({ ...saved, visits: [visitAt(V1, NOW)] });
    expect(await counts()).toEqual({ saved: 2, visited: 1 });
  });

  it("TC-bookmark-recordVisit-02 records another visit after the first", async () => {
    const first = visitAt(V1, "2026-04-10T18:00Z");
    await seed(
      [publishedStore(1)],
      [save(1, 1, { visits: [first] }), save(2, 1)],
    );
    expect(await run(V2)).toEqual({
      kind: "Visited",
      visitId: V2,
      newlySaved: false,
    });
    expect((await find())?.visits).toEqual([first, visitAt(V2, NOW)]);
    expect(await counts()).toEqual({ saved: 2, visited: 1 });
  });

  it("TC-bookmark-recordVisit-05 records a visit to a store withdrawn since", async () => {
    await seed([publishedStore(1)], [save(1, 1)]);
    await change(publishedStore(1, "Luna", {}, WITHDRAWN));
    expect(await run()).toEqual({
      kind: "Visited",
      visitId: V1,
      newlySaved: false,
    });
    expect((await find())?.visits).toEqual([visitAt(V1, NOW)]);
  });

  it("TC-bookmark-recordVisit-11 saves the store with the visit", async () => {
    await seed([publishedStore(1)], [save(2, 1)]);
    expect(await run()).toEqual({
      kind: "Visited",
      visitId: V1,
      newlySaved: true,
    });
    expect(await find()).toEqual({
      userId: U1,
      storeId: S1,
      savedAt: new Date(NOW),
      visits: [visitAt(V1, NOW)],
      memo: null,
    });
    expect(await counts()).toEqual({ saved: 2, visited: 1 });
  });

  it("TC-bookmark-recordVisit-12 refuses a rejected store that is not saved", async () => {
    await seed([draftStore(1, { kind: "rejected", place: place() })]);
    expect(await run()).toEqual({ kind: "NotSavable" });
    expect(await find()).toBeNull();
  });

  it("TC-bookmark-recordVisit-13 refuses a guest who became part of an account", async () => {
    await seedGoneGuest();
    expect(await run(V1, userId(8))).toEqual({ kind: "UnknownUser" });
    expect(await find(userId(8))).toBeNull();
  });

  it("keeps the visits in order when the clock went back", async () => {
    const first = visitAt(V1, NOW);
    await seed([publishedStore(1)], [save(1, 1, { visits: [first] })]);
    await run(V2, U1, "2026-05-02T11:59Z");
    expect((await find())?.visits.map(({ id }) => id)).toEqual([V2, V1]);
  });

  it("lists a waiting store when the visit is its second save", async () => {
    await seed([draftStore(1)], [save(2, 1)]);
    await run();
    expect(await repositories.stores.findById(S1)).toEqual(
      publishedStore(1, "Luna", { version: 2 }, AWAITING_REVIEW),
    );
  });

  it("follows a merged store", async () => {
    await seed([publishedStore(2), mergedStore(1, 2)], [save(1, 2)]);
    expect(await run()).toMatchObject({ kind: "Visited", newlySaved: false });
    expect((await find(U1, storeId(2)))?.visits).toHaveLength(1);
  });

  it("tells that a store does not exist", async () => {
    await seed([]);
    expect(await run()).toEqual({ kind: "NotFound" });
  });

  it("keeps both of two visits recorded at once", async () => {
    await seed([publishedStore(1)]);
    const results = await Promise.all([run(V1), run(V2)]);
    expect(
      results
        .map((result) => result.kind === "Visited" && result.newlySaved)
        .sort(),
    ).toEqual([false, true]);
    expect((await find())?.visits).toHaveLength(2);
  });
});
