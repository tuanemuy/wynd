import {
  memo,
  mergedStore,
  publishedStore,
  save,
  storeId,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { describe, expect, it } from "vitest";
import { deleteVisit } from "../deleteVisit";
import { recordVisit } from "../recordVisit";
import { setMemo } from "../setMemo";
import {
  container,
  counts,
  find,
  S1,
  seed,
  TERRACE,
  U1,
  V1,
  V2,
  visitAt,
} from "./records";

const v1 = visitAt(V1, "2026-04-10T18:00Z");
const key = { userId: U1, storeId: S1 };

describe("deleteVisit", () => {
  const run = (visitId = V1) =>
    deleteVisit({ container: container(), input: { ...key, visitId } });

  it("TC-bookmark-deleteVisit-01 deletes a visit and keeps the save", async () => {
    const saved = save(1, 1, {
      savedAt: new Date("2026-04-01T09:00Z"),
      visits: [v1],
      memo: TERRACE,
    });
    await seed([publishedStore(1)], [saved, save(2, 1)]);
    expect(await run()).toEqual({ kind: "Deleted" });
    expect(await find()).toEqual({ ...saved, visits: [] });
    expect(await counts()).toEqual({ saved: 2, visited: 0 });
  });

  it("TC-bookmark-deleteVisit-02 tells that there is no such visit", async () => {
    await seed([publishedStore(1)], [save(1, 1, { visits: [v1] })]);
    expect(await run(V2)).toEqual({ kind: "VisitNotFound" });
    expect((await find())?.visits).toEqual([v1]);
  });

  it("TC-bookmark-deleteVisit-03 tells that the store is not saved", async () => {
    await seed([publishedStore(1)]);
    expect(await run()).toEqual({ kind: "NotSaved" });
    expect(await find()).toBeNull();
  });

  it("deletes a visit once, however many times it is asked to", async () => {
    await seed([publishedStore(1)], [save(1, 1, { visits: [v1] })]);
    const results = await Promise.all([run(), run()]);
    expect(results.map(({ kind }) => kind).sort()).toEqual([
      "Deleted",
      "VisitNotFound",
    ]);
  });
});

describe("setMemo", () => {
  const run = (text: string) =>
    setMemo({ container: container(), input: { ...key, memo: text } });

  it("TC-bookmark-setMemo-01 sets the trimmed memo", async () => {
    const saved = save(1, 1, { visits: [v1] });
    await seed([publishedStore(1)], [saved]);
    expect(await run(" 窓際の席がいい ")).toEqual({ kind: "Updated" });
    expect(await find()).toEqual({ ...saved, memo: "窓際の席がいい" });
  });

  it("TC-bookmark-setMemo-02 removes the memo with a blank one", async () => {
    await seed([publishedStore(1)], [save(1, 1, { memo: TERRACE })]);
    expect(await run("  ")).toEqual({ kind: "Updated" });
    expect((await find())?.memo).toBeNull();
  });

  it("TC-bookmark-setMemo-03 refuses a second line", async () => {
    await seed([publishedStore(1)], [save(1, 1, { memo: TERRACE })]);
    expect(await run("1行目\n2行目")).toEqual({ kind: "InvalidMemo" });
    expect((await find())?.memo).toBe("テラス席");
  });

  it("TC-bookmark-setMemo-04 tells that the store is not saved", async () => {
    await seed([publishedStore(1)]);
    expect(await run("テラス席")).toEqual({ kind: "NotSaved" });
    expect(await find()).toBeNull();
  });

  it("TC-bookmark-setMemo-05 loses neither a memo nor a visit made at once", async () => {
    await seed([publishedStore(1)], [save(1, 1)]);
    const [updated, visited] = await Promise.all([
      run("テラス席"),
      recordVisit({
        container: container("2026-05-02T12:00Z", V1),
        input: key,
      }),
    ]);
    expect(updated).toEqual({ kind: "Updated" });
    expect(visited).toMatchObject({ kind: "Visited", visitId: V1 });
    expect(await find()).toMatchObject({
      memo: "テラス席",
      visits: [{ id: V1 }],
    });
  });

  it("takes 100 characters and refuses 101", async () => {
    await seed([publishedStore(1)], [save(1, 1)]);
    expect(await run("𠮷".repeat(100))).toEqual({ kind: "Updated" });
    expect(await run("あ".repeat(101))).toEqual({ kind: "InvalidMemo" });
    expect((await find())?.memo).toBe(memo("𠮷".repeat(100)));
  });

  it("follows a merged store, and tells that a store does not exist", async () => {
    await seed([publishedStore(2), mergedStore(1, 2)], [save(1, 2)]);
    expect(await run("テラス席")).toEqual({ kind: "Updated" });
    expect((await find(U1, storeId(2)))?.memo).toBe("テラス席");
    const input = { userId: U1, storeId: storeId(9), memo: "" };
    expect(await setMemo({ container: container(), input })).toEqual({
      kind: "NotSaved",
    });
  });
});
