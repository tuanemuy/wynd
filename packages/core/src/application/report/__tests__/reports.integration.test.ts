import {
  addStore,
  draftStore,
  instagram,
  publishedStore,
  report,
  reportId,
  repositories,
  storeId,
  unwrap,
  WITHDRAWN,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import type { Report, ReportKind } from "@repo/core/domain/report/entity";
import { describe, expect, it } from "vitest";
import { A1, A2 } from "../../__tests__/actors";
import { container } from "../../__tests__/container";
import { mergeStores } from "../../store/mergeStores";
import { rejectStore } from "../../store/rejectStore";
import { dismissReport } from "../dismissReport";
import { listOpenReports } from "../listOpenReports";
import { listStoreReports } from "../listStoreReports";
import { resolveReport } from "../resolveReport";
import { submitReport } from "../submitReport";

const { reports } = repositories;
const [S1, S2, S3] = [storeId(1), storeId(2), storeId(3)] as const;
const R1 = reportId(1);

const on = (
  n: number,
  store: number,
  day: string,
  kind: ReportKind = "closed",
) => report(n, store, { kind, createdAt: new Date(`${day}T10:00Z`) });
const insert = async (...given: Report[]) => {
  for (const each of given) await reports.insert(each);
};
const close = async (closing: Report, kind: "resolved" | "dismissed") =>
  unwrap(await reports.save({ ...closing, status: { kind } }, 1));
const addStores = async (...given: number[]) => {
  for (const n of given) await addStore(publishedStore(n));
};
const openIds = async () =>
  (await reports.listOpen(null, 100)).reports.map(({ id }) => id);

describe("submitReport", () => {
  const submit = (id: number, storeIdGiven = S1) =>
    submitReport({
      container: {
        ...container,
        idGenerator: { newId: () => reportId(id) },
        clock: { now: () => new Date("2026-05-01T10:00Z") },
      },
      input: { storeId: storeIdGiven, kind: "closed" },
    });

  it("TC-report-submitReport-01 takes the report of a listed store", async () => {
    await addStores(1);
    expect(await submit(1)).toEqual({ kind: "Accepted" });
    expect(await reports.findById(R1)).toEqual(on(1, 1, "2026-05-01"));
  });

  it("TC-report-submitReport-05 takes the report of a store that has withdrawn", async () => {
    await addStore(publishedStore(1, "Luna", {}, WITHDRAWN));
    expect(await submit(5)).toEqual({ kind: "Accepted" });
    expect(await reports.findById(reportId(5))).toMatchObject({
      storeId: S1,
      status: { kind: "open" },
    });
  });

  it("TC-report-submitReport-07 takes none of a store that was never listed", async () => {
    await addStore(draftStore(1));
    expect(await submit(1)).toEqual({ kind: "NotReportable" });
    expect(await openIds()).toEqual([]);
  });

  it("gives the report of a merged store to the current one", async () => {
    await addStores(1, 2);
    await merge(1, 2);
    expect(await submit(1)).toEqual({ kind: "Accepted" });
    expect(await reports.findById(R1)).toMatchObject({ storeId: S2 });
  });

  it("finds no unknown store", async () => {
    expect(await submit(1)).toEqual({ kind: "NotFound" });
  });
});

const merge = async (source: number, target: number, targetVersion = 1) => {
  const input = {
    admin: A1,
    sourceId: storeId(source),
    sourceVersion: 1,
    targetId: storeId(target),
    targetVersion,
  };
  expect(await mergeStores({ container, input })).toEqual({ kind: "Merged" });
};

describe("listOpenReports", () => {
  const list = (cursor: string | null = null) =>
    listOpenReports({ container, input: { admin: A1, cursor } });

  it("TC-report-listOpenReports-01 lists the open reports, oldest first", async () => {
    await addStores(1, 2);
    const [r3, r4] = [on(3, 1, "2026-04-30"), on(4, 1, "2026-04-29")];
    await insert(
      on(1, 1, "2026-05-02"),
      on(2, 2, "2026-05-01", "wrongInfo"),
      r3,
      r4,
    );
    await close(r3, "resolved");
    await close(r4, "dismissed");
    const { reports: found, nextCursor } = await list();
    expect(found.map(({ id }) => id)).toEqual([reportId(2), R1]);
    expect(found[0]).toMatchObject({
      id: reportId(2),
      storeId: S2,
      kind: "wrongInfo",
      createdAt: new Date("2026-05-01T10:00Z"),
      store: { id: S2, name: "Luna", state: "listed" },
    });
    expect(nextCursor).toBeNull();
  });

  it("TC-report-listOpenReports-03 keeps the reports of a rejected and of a merged store", async () => {
    await addStores(1, 2, 3);
    await insert(on(1, 1, "2026-05-01"), on(2, 2, "2026-05-02"));
    const input = { admin: A1, storeId: S1, version: 1 };
    expect(await rejectStore({ container, input })).toEqual({
      kind: "Rejected",
    });
    await merge(2, 3);
    const { reports: found } = await list();
    expect(
      found.map(({ id, storeId: reported, store }) => [
        id,
        reported,
        store.id,
        store.state,
      ]),
    ).toEqual([
      [R1, S1, S1, "rejected"],
      [reportId(2), S2, S3, "listed"],
    ]);
    expect(await reports.findById(R1)).toMatchObject({
      status: { kind: "open" },
    });
  });

  it("reads on after 50 reports", async () => {
    await addStores(1);
    for (let n = 1; n <= 51; n += 1) await insert(report(n, 1));
    const first = await list();
    expect(first.reports).toHaveLength(50);
    const second = await list(first.nextCursor);
    expect(second.reports.map(({ id }) => id)).toEqual([reportId(51)]);
    expect(second.nextCursor).toBeNull();
  });
});

describe("listStoreReports", () => {
  const list = async (id = S1) =>
    listStoreReports({ container, input: { admin: A1, storeId: id } });

  it("TC-report-listStoreReports-01 lists the open reports of the store", async () => {
    await addStores(1, 4);
    const r2 = on(2, 1, "2026-05-02");
    await insert(
      on(1, 1, "2026-05-01", "wrongInfo"),
      r2,
      on(4, 4, "2026-05-01"),
    );
    await close(r2, "resolved");
    expect(await list()).toEqual([
      {
        id: R1,
        storeId: S1,
        kind: "wrongInfo",
        createdAt: new Date("2026-05-01T10:00Z"),
      },
    ]);
  });

  it("TC-report-listStoreReports-02 has those of the stores merged into it", async () => {
    await addStores(1, 2, 3);
    await insert(
      on(1, 1, "2026-05-03"),
      on(2, 2, "2026-05-01"),
      on(3, 3, "2026-05-02"),
    );
    await merge(2, 1);
    await merge(3, 1, 2);
    const expected = [2, 3, 1].map(reportId);
    expect((await list()).map(({ id }) => id)).toEqual(expected);
    expect((await list(S2)).map(({ id }) => id)).toEqual(expected);
  });

  it("lists none of an unknown store", async () => {
    expect(await list()).toEqual([]);
  });

  it("reads the reports of more stores than one call takes", async () => {
    await addStore(publishedStore(1, "Luna", { links: [instagram("kept")] }));
    for (let n = 2; n <= 102; n += 1) {
      await addStore({
        kind: "merged",
        id: storeId(n),
        mergedInto: S1,
        version: 1,
      });
      await insert(
        report(n, n, { createdAt: new Date(Date.UTC(2026, 0, 1, 0, 200 - n)) }),
      );
    }
    const found = await list();
    expect(found.map(({ id }) => id)).toEqual(
      Array.from({ length: 101 }, (_, i) => reportId(102 - i)),
    );
  });
});

const RESOLVING = {
  closeIt: resolveReport,
  closeOther: dismissReport,
  kind: "Resolved",
  status: "resolved",
  other: "dismissed",
} as const;
const DISMISSING = {
  closeIt: dismissReport,
  closeOther: resolveReport,
  kind: "Dismissed",
  status: "dismissed",
  other: "resolved",
} as const;

const runBy = ({ closeIt }: typeof RESOLVING | typeof DISMISSING) =>
  closeIt({ container, input: { admin: A1, reportId: R1 } });

describe("closing a report", () => {
  it.each([
    ["TC-report-resolveReport-01 closes an open report", RESOLVING],
    ["TC-report-dismissReport-01 closes an open report", DISMISSING],
  ] as const)("%s", async (_, closing) => {
    await addStores(1);
    await insert(report(1, 1));
    expect(await runBy(closing)).toEqual({ kind: closing.kind });
    expect(await reports.findById(R1)).toMatchObject({
      status: { kind: closing.status },
      version: 2,
    });
    expect(await openIds()).toEqual([]);
  });

  it.each([
    ["TC-report-resolveReport-02 leaves a closed report as it is", RESOLVING],
    ["TC-report-dismissReport-02 leaves a closed report as it is", DISMISSING],
  ] as const)("%s", async (_, closing) => {
    await addStores(1);
    await insert(report(1, 1));
    const closed = await close(report(1, 1), closing.other);
    expect(await runBy(closing)).toEqual({ kind: "AlreadyClosed" });
    expect(await reports.findById(R1)).toEqual(closed);
  });

  it.each([
    ["TC-report-resolveReport-03 comes after the other admin", RESOLVING],
    ["TC-report-dismissReport-03 comes after the other admin", DISMISSING],
  ] as const)("%s", async (_, { closeIt, closeOther, other }) => {
    await addStores(1);
    await insert(report(1, 1));
    // The other admin commits before this one does. Its calls start outside of
    // the scope of this one, which would refuse them.
    let first = true;
    const { report: real } = container.unitsOfWork;
    let started = () => {};
    const slow: typeof real = {
      run: (work) =>
        real.run(async (tx) => {
          const result = await work(tx);
          if (first) {
            first = false;
            started();
            await otherAdmin;
          }
          return result;
        }),
    };
    const otherAdmin = new Promise<void>((resolve) => {
      started = resolve;
    }).then(async () => {
      expect(
        (await closeOther({ container, input: { admin: A2, reportId: R1 } }))
          .kind,
      ).not.toBe("AlreadyClosed");
    });
    const used = {
      ...container,
      unitsOfWork: { ...container.unitsOfWork, report: slow },
    };
    const mine = closeIt({
      container: used,
      input: { admin: A1, reportId: R1 },
    });
    expect(await mine).toEqual({ kind: "AlreadyClosed" });
    expect(await reports.findById(R1)).toMatchObject({
      status: { kind: other },
      version: 2,
    });
  });

  it.each([
    ["resolving", RESOLVING],
    ["dismissing", DISMISSING],
  ] as const)("%s finds no unknown report", async (_, closing) => {
    expect(await runBy(closing)).toEqual({ kind: "NotFound" });
  });
});
