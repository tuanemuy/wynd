import type { Report } from "@repo/core/domain/report/entity";
import { beforeEach, describe, expect, it } from "vitest";
import {
  at,
  failure,
  publishedStore,
  race,
  report,
  reportId,
  repositories,
  storeId,
  survey,
  surveyId,
  unwrap,
} from "./fixtures";

const { reports, stores, surveys } = repositories;

describe("ReportRepository", () => {
  const r1 = reportId(1);
  const open = report(1, 1);
  const resolved = report(1, 1, { status: { kind: "resolved" } });
  const dismissed = report(1, 1, { status: { kind: "dismissed" } });

  beforeEach(async () => {
    unwrap(await stores.save(publishedStore(1), null));
  });

  it("TC-ports-reportRepository-01 adds a report", async () => {
    await reports.insert(open);
    expect(await reports.findById(r1)).toEqual(open);
  });

  it("TC-ports-reportRepository-02 starts at version 1", async () => {
    await reports.insert(report(1, 1, { kind: "other", version: 7 }));
    expect(await reports.findById(r1)).toEqual(report(1, 1, { kind: "other" }));
  });

  it("TC-ports-reportRepository-03 finds no unknown report", async () => {
    expect(await reports.findById(r1)).toBeNull();
  });

  it("TC-ports-reportRepository-04 replaces a report and raises the version", async () => {
    await reports.insert(open);
    const next = { ...resolved, version: 2 };
    expect(await reports.save(resolved, 1)).toEqual({ ok: true, value: next });
    expect(await reports.findById(r1)).toEqual(next);
  });

  it("TC-ports-reportRepository-05 refuses an old version", async () => {
    await reports.insert(open);
    unwrap(await reports.save(open, 1));
    expect(await reports.save(dismissed, 1)).toEqual(
      failure("VersionConflict"),
    );
    expect(await reports.findById(r1)).toEqual({ ...open, version: 2 });
  });

  it("TC-ports-reportRepository-06 refuses to replace an unknown report", async () => {
    expect(await reports.save(open, 1)).toEqual(failure("NotFound"));
    expect(await reports.findById(r1)).toBeNull();
  });

  it("TC-ports-reportRepository-07 lets one of two saves with one version win", async () => {
    await reports.insert(open);
    const both = [resolved, dismissed] as const;
    const { winner, loser, results } = await race(
      reports.save(both[0], 1),
      reports.save(both[1], 1),
    );
    expect(results[loser]).toEqual(failure("VersionConflict"));
    const next = { ...both[winner], version: 2 };
    expect(results[winner]).toEqual({ ok: true, value: next });
    expect(await reports.findById(r1)).toEqual(next);
  });

  const idsOf = (page: Readonly<{ reports: readonly Report[] }>) =>
    page.reports.map(({ id }) => id);
  const ids = (...given: number[]) => given.map(reportId);
  const insert = async (...given: Report[]) => {
    for (const each of given) await reports.insert(each);
  };
  const on = (n: number, time: string, store = 1) =>
    report(n, store, { createdAt: at(time) });
  const close = async (closing: Report, kind: "resolved" | "dismissed") =>
    unwrap(await reports.save({ ...closing, status: { kind } }, 1));
  const abcd = [on(1, "10:00"), on(2, "11:00"), on(3, "12:00"), on(4, "13:00")];
  const minutes = (count: number) =>
    Array.from({ length: count }, (_, i) =>
      report(i + 1, 1, {
        createdAt: new Date(at("10:00").getTime() + i * 60_000),
      }),
    );
  const addStores = async (first: number, last: number) => {
    for (let n = first; n <= last; n += 1) {
      unwrap(await stores.save(publishedStore(n), null));
    }
  };

  it("TC-ports-reportRepository-08 lists none", async () => {
    expect(await reports.listOpen(null, 100)).toEqual({
      reports: [],
      nextCursor: null,
    });
  });

  it("TC-ports-reportRepository-09 lists the only one", async () => {
    await insert(open);
    expect(await reports.listOpen(null, 100)).toEqual({
      reports: [open],
      nextCursor: null,
    });
  });

  it("TC-ports-reportRepository-10 puts the oldest first", async () => {
    await insert(on(1, "12:00"), on(2, "10:00"), on(3, "11:00"));
    expect(idsOf(await reports.listOpen(null, 100))).toEqual(ids(2, 3, 1));
  });

  it("TC-ports-reportRepository-11 puts those of one time by id", async () => {
    await insert(report(2, 1), report(1, 1));
    expect(idsOf(await reports.listOpen(null, 100))).toEqual(ids(1, 2));
  });

  it("TC-ports-reportRepository-12 leaves out the closed ones", async () => {
    await insert(report(1, 1), report(2, 1), report(3, 1));
    await close(report(2, 1), "resolved");
    await close(report(3, 1), "dismissed");
    expect(idsOf(await reports.listOpen(null, 100))).toEqual(ids(1));
  });

  it("TC-ports-reportRepository-13 has no more after exactly one page", async () => {
    await insert(...abcd.slice(0, 3));
    const page = await reports.listOpen(null, 3);
    expect(idsOf(page)).toEqual(ids(1, 2, 3));
    expect(page.nextCursor).toBeNull();
  });

  it.each([
    ["TC-ports-reportRepository-14 reads the one after a page", 4, 3],
    ["TC-ports-reportRepository-15 reads one at a time", 2, 1],
    [
      "TC-ports-reportRepository-17 reads the one after the largest page",
      101,
      100,
    ],
  ])("%s", async (_, stored, limit) => {
    await insert(...minutes(stored));
    const all = minutes(stored).map(({ id }) => id);
    const first = await reports.listOpen(null, limit);
    expect(idsOf(first)).toEqual(all.slice(0, limit));
    expect(first.nextCursor).not.toBeNull();
    const second = await reports.listOpen(first.nextCursor, limit);
    expect(idsOf(second)).toEqual(all.slice(limit));
    expect(second.nextCursor).toBeNull();
  });

  it("TC-ports-reportRepository-16 reads on among reports of one time", async () => {
    await insert(...[5, 3, 1, 4, 2].map((n) => report(n, 1)));
    const found: string[] = [];
    let cursor: string | null = null;
    do {
      const page = await reports.listOpen(cursor, 2);
      found.push(...idsOf(page));
      cursor = page.nextCursor;
    } while (cursor !== null);
    expect(found).toEqual(ids(1, 2, 3, 4, 5));
  });

  it("TC-ports-reportRepository-18 leaves out one just closed", async () => {
    await insert(open);
    await close(open, "resolved");
    expect(idsOf(await reports.listOpen(null, 100))).toEqual([]);
  });

  it("TC-ports-reportRepository-19 lists none of a store", async () => {
    expect(await reports.listOpenByStores([storeId(1)])).toEqual([]);
  });

  it("TC-ports-reportRepository-20 lists those of a store", async () => {
    await insert(open);
    expect(await reports.listOpenByStores([storeId(1)])).toEqual([open]);
  });

  it("TC-ports-reportRepository-21 lists the open ones of the stores", async () => {
    await addStores(2, 3);
    await insert(
      on(1, "12:00"),
      on(2, "10:00", 2),
      on(3, "11:00"),
      on(4, "09:00", 3),
      on(5, "08:00"),
    );
    await close(on(5, "08:00"), "resolved");
    const found = await reports.listOpenByStores([storeId(1), storeId(2)]);
    expect(found.map(({ id }) => id)).toEqual(ids(2, 3, 1));
  });

  it("TC-ports-reportRepository-22 puts those of one time by id", async () => {
    await addStores(2, 2);
    await insert(report(2, 2), report(1, 1));
    const found = await reports.listOpenByStores([storeId(1), storeId(2)]);
    expect(found.map(({ id }) => id)).toEqual(ids(1, 2));
  });

  const storeIds = (count: number) =>
    Array.from({ length: count }, (_, i) => storeId(i + 1));

  it("TC-ports-reportRepository-23 lists those of 100 stores", async () => {
    await addStores(2, 101);
    for (let n = 1; n <= 101; n += 1) await insert(report(n, n));
    const found = await reports.listOpenByStores(storeIds(100));
    expect(found.map((each) => each.storeId)).toEqual(storeIds(100));
  });

  it("TC-ports-reportRepository-24 refuses a limit over 100", async () => {
    await insert(open);
    await expect(reports.listOpen(null, 101)).rejects.toThrow();
  });

  it("TC-ports-reportRepository-25 refuses more than 100 stores", async () => {
    await addStores(2, 101);
    for (let n = 1; n <= 101; n += 1) await insert(report(n, n));
    await expect(reports.listOpenByStores(storeIds(101))).rejects.toThrow();
  });

  it("refuses to list the reports of no store", async () => {
    await expect(reports.listOpenByStores([])).rejects.toThrow();
  });

  it("TC-ports-reportRepository-26 skips none when one is closed", async () => {
    await insert(...abcd);
    const first = await reports.listOpen(null, 2);
    expect(idsOf(first)).toEqual(ids(1, 2));
    await close(on(2, "11:00"), "resolved");
    const second = await reports.listOpen(first.nextCursor, 2);
    expect(idsOf(second)).toEqual(ids(3, 4));
    expect(second.nextCursor).toBeNull();
  });
});

describe("SurveyRepository", () => {
  const sv1 = surveyId(1);
  const running = survey(1);
  const cancelled = survey(1, { status: { kind: "cancelled" } });
  const onPage2 = survey(1, { status: { kind: "running", pageToken: "p2" } });

  it("TC-ports-surveyRepository-01 adds a survey", async () => {
    await surveys.insert(running);
    expect(await surveys.findById(sv1)).toEqual(running);
  });

  it("TC-ports-surveyRepository-02 starts at version 1", async () => {
    await surveys.insert(survey(1, { version: 5 }));
    expect(await surveys.findById(sv1)).toEqual(running);
  });

  it("TC-ports-surveyRepository-03 finds no unknown survey", async () => {
    expect(await surveys.findById(sv1)).toBeNull();
  });

  it("TC-ports-surveyRepository-07 keeps the progress of a survey", async () => {
    await surveys.insert(running);
    const next = { ...onPage2, version: 2 };
    expect(await surveys.save(onPage2, 1)).toEqual({ ok: true, value: next });
    expect(await surveys.findById(sv1)).toEqual(next);
  });

  it("TC-ports-surveyRepository-08 refuses an old version", async () => {
    await surveys.insert(running);
    unwrap(await surveys.save(running, 1));
    expect(await surveys.save(cancelled, 1)).toEqual(
      failure("VersionConflict"),
    );
    expect(await surveys.findById(sv1)).toEqual({ ...running, version: 2 });
  });

  it("TC-ports-surveyRepository-09 refuses to replace an unknown survey", async () => {
    expect(await surveys.save(running, 1)).toEqual(failure("NotFound"));
    expect(await surveys.findById(sv1)).toBeNull();
  });

  it("TC-ports-surveyRepository-10 lets one of two saves with one version win", async () => {
    await surveys.insert(running);
    const both = [cancelled, onPage2] as const;
    const { winner, loser, results } = await race(
      surveys.save(both[0], 1),
      surveys.save(both[1], 1),
    );
    expect(results[loser]).toEqual(failure("VersionConflict"));
    const next = { ...both[winner], version: 2 };
    expect(results[winner]).toEqual({ ok: true, value: next });
    expect(await surveys.findById(sv1)).toEqual(next);
  });

  type SurveyValue = typeof running;
  const insert = async (...given: SurveyValue[]) => {
    for (const each of given) await surveys.insert(each);
  };
  const end = async (n: number, kind: "completed" | "cancelled" | "failed") => {
    const stored = await surveys.findById(surveyId(n));
    if (!stored) throw new Error("There is no such survey");
    unwrap(await surveys.save({ ...stored, status: { kind } }, 1));
  };
  const idsOf = (found: readonly SurveyValue[]) => found.map(({ id }) => id);
  const ids = (...given: number[]) => given.map(surveyId);
  const on = (n: number, time: string) => survey(n, { startedAt: at(time) });
  /** The newest first. */
  const minutes = (count: number) =>
    Array.from({ length: count }, (_, i) =>
      survey(i + 1, {
        startedAt: new Date(at("10:00").getTime() - i * 60_000),
      }),
    );

  it("TC-ports-surveyRepository-05 lists only the running ones", async () => {
    await insert(survey(1), survey(2), survey(3), survey(4));
    await end(1, "completed");
    await end(2, "cancelled");
    await end(3, "failed");
    expect(await surveys.listRunning()).toEqual([survey(4)]);
  });

  it("TC-ports-surveyRepository-11 lists no running one", async () => {
    expect(await surveys.listRunning()).toEqual([]);
  });

  it("TC-ports-surveyRepository-12 lists the running one", async () => {
    await insert(running);
    expect(await surveys.listRunning()).toEqual([running]);
  });

  it("TC-ports-surveyRepository-13 leaves out one just completed", async () => {
    await insert(running);
    await end(1, "completed");
    expect(await surveys.listRunning()).toEqual([]);
  });

  it("TC-ports-surveyRepository-23 lists all running ones", async () => {
    await insert(survey(1), survey(2));
    expect(idsOf(await surveys.listRunning()).sort()).toEqual(ids(1, 2));
  });

  it("TC-ports-surveyRepository-14 lists no recent one", async () => {
    expect(await surveys.listRecent(50)).toEqual([]);
  });

  it("TC-ports-surveyRepository-15 lists the only one", async () => {
    await insert(running);
    expect(await surveys.listRecent(50)).toEqual([running]);
  });

  it("TC-ports-surveyRepository-16 lists the newest first in any state", async () => {
    await insert(
      on(1, "10:00"),
      on(2, "12:00"),
      on(3, "11:00"),
      on(4, "13:00"),
    );
    await end(1, "completed");
    await end(2, "failed");
    await end(3, "cancelled");
    expect(idsOf(await surveys.listRecent(50))).toEqual(ids(4, 2, 3, 1));
  });

  it.each([
    ["TC-ports-surveyRepository-17 lists the newest one", 3, 1],
    ["TC-ports-surveyRepository-18 lists as many as the limit", 50, 50],
    ["TC-ports-surveyRepository-19 lists no more than the limit", 51, 50],
  ])("%s", async (_, stored, limit) => {
    await insert(...minutes(stored).reverse());
    expect(await surveys.listRecent(limit)).toEqual(
      minutes(stored).slice(0, limit),
    );
  });

  it.each([
    [
      "TC-ports-surveyRepository-20 puts those of one time by id",
      50,
      [1, 3, 2],
    ],
    ["TC-ports-surveyRepository-21 cuts those of one time by id", 1, [1]],
  ])("%s", async (_, limit, expected) => {
    await insert(on(3, "10:00"), on(1, "10:00"), on(2, "09:00"));
    expect(idsOf(await surveys.listRecent(limit))).toEqual(ids(...expected));
  });

  it("TC-ports-surveyRepository-22 refuses a limit over 50", async () => {
    await insert(running);
    await expect(surveys.listRecent(51)).rejects.toThrow();
  });
});
