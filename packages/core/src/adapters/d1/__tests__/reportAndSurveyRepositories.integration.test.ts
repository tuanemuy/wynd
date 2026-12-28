import { beforeEach, describe, expect, it } from "vitest";
import {
  failure,
  publishedStore,
  race,
  report,
  reportId,
  repositories,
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
});
