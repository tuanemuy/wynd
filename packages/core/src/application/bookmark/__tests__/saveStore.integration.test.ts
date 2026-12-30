import {
  AWAITING_REVIEW,
  draftStore,
  member,
  mergedStore,
  place,
  publishedStore,
  repositories,
  save,
  storeId,
  storeName,
  unwrapVoid,
  userId,
  WITHDRAWN,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { Conflict } from "@repo/core/domain/shared/ports/unitOfWork";
import { describe, expect, it } from "vitest";
import { saveStore } from "../saveStore";
import {
  container,
  counts,
  find,
  S1,
  seed,
  seedGoneGuest,
  TERRACE,
  U1,
  visitAt,
} from "./records";

const now = "2026-05-01T10:00Z";
const run = (user = U1, store = S1) =>
  saveStore({
    container: container(now),
    input: { userId: user, storeId: store },
  });

const waiting = () =>
  draftStore(
    1,
    { kind: "awaitingConfirmation", place: place() },
    { name: storeName("喫茶ひなた") },
  );

describe("saveStore", () => {
  it("TC-bookmark-saveStore-01 saves a listed store", async () => {
    await seed(
      [publishedStore(1)],
      [save(2, 1), save(3, 1, { visits: [visitAt("v", now)] })],
    );
    expect(await run()).toEqual({ kind: "Saved", storeId: S1 });
    expect(await find()).toEqual({
      userId: U1,
      storeId: S1,
      savedAt: new Date(now),
      visits: [],
      memo: null,
    });
    expect(await counts()).toEqual({ saved: 3, visited: 1 });
  });

  it("TC-bookmark-saveStore-02 saves the store a merged one leads to", async () => {
    await seed([publishedStore(2), mergedStore(1, 2)]);
    expect(await run()).toEqual({ kind: "Saved", storeId: storeId(2) });
    expect(await find(U1, storeId(2))).not.toBeNull();
    expect(await find()).toBeNull();
  });

  it("TC-bookmark-saveStore-03 leaves an earlier save as it is", async () => {
    const earlier = save(1, 1, {
      savedAt: new Date("2026-04-01T09:00Z"),
      visits: [visitAt("v", "2026-04-02T09:00Z")],
      memo: TERRACE,
    });
    await seed([publishedStore(1)], [earlier]);
    expect(await run()).toEqual({ kind: "AlreadySaved" });
    expect(await find()).toEqual(earlier);
    expect(await counts()).toEqual({ saved: 1, visited: 1 });
  });

  it("TC-bookmark-saveStore-04 keeps a store waiting after its first save", async () => {
    await seed([waiting()]);
    expect(await run()).toEqual({ kind: "Saved", storeId: S1 });
    expect(await find()).not.toBeNull();
    expect(await repositories.stores.findById(S1)).toEqual(waiting());
  });

  it("TC-bookmark-saveStore-06 refuses a withdrawn store", async () => {
    await seed([publishedStore(1, "Luna", {}, WITHDRAWN)]);
    expect(await run()).toEqual({ kind: "NotSavable" });
    expect(await find()).toBeNull();
  });

  it("TC-bookmark-saveStore-07 lists a waiting store with the second save", async () => {
    await seed([waiting()], [save(2, 1)]);
    expect(await run()).toEqual({ kind: "Saved", storeId: S1 });
    expect(await repositories.stores.findById(S1)).toEqual(
      publishedStore(1, "喫茶ひなた", { version: 2 }, AWAITING_REVIEW),
    );
    expect(await counts()).toEqual({ saved: 2, visited: 0 });
  });

  it("TC-bookmark-saveStore-09 refuses a guest who became part of an account", async () => {
    await seedGoneGuest();
    expect(await run(userId(8))).toEqual({ kind: "UnknownUser" });
    expect(await find(userId(8))).toBeNull();
    expect(await counts()).toEqual({ saved: 1, visited: 0 });
  });

  it("saves a store that awaits its address", async () => {
    await seed([draftStore(1, { kind: "awaitingAddress" })]);
    expect(await run()).toEqual({ kind: "Saved", storeId: S1 });
    expect(await run(userId(2))).toEqual({ kind: "Saved", storeId: S1 });
    // Without an address, no number of people lists it.
    expect((await repositories.stores.findById(S1))?.kind).toBe("draft");
  });

  it("tells that a store does not exist", async () => {
    await seed([]);
    expect(await run()).toEqual({ kind: "NotFound" });
  });

  it("tells an earlier save from a store that can't be saved any more", async () => {
    await seed([publishedStore(1, "Luna", {}, WITHDRAWN)], [save(1, 1)]);
    expect(await run()).toEqual({ kind: "AlreadySaved" });
  });

  it("lets one of two saves of a user win", async () => {
    await seed([waiting()]);
    const results = await Promise.all([run(), run()]);
    expect(results.map(({ kind }) => kind).sort()).toEqual([
      "AlreadySaved",
      "Saved",
    ]);
    expect(await counts()).toEqual({ saved: 1, visited: 0 });
  });

  it("lists a waiting store when two people save it at once", async () => {
    await seed([waiting()]);
    unwrapVoid(await repositories.users.insert(member(4, "a@example.com")));
    await Promise.all([run(), run(userId(4))]);
    expect(await repositories.stores.findById(S1)).toMatchObject({
      kind: "published",
      status: { kind: "listed", review: "awaitingReview" },
    });
  });

  it("returns a conflict instead of throwing it", async () => {
    const base = container(now);
    const unitsOfWork = {
      ...base.unitsOfWork,
      bookmark: { run: () => Promise.reject(new Conflict()) },
    };
    const input = { userId: U1, storeId: S1 };
    expect(
      await saveStore({ container: { ...base, unitsOfWork }, input }),
    ).toEqual({ kind: "Conflict" });
  });
});
