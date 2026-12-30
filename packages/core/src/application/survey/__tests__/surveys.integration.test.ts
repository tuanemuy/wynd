import {
  AWAITING_REVIEW,
  addStore,
  draftStore,
  place,
  publishedStore,
  repositories,
  storeName,
  survey,
  surveyId,
  unwrap,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { Circle, GeoPoint } from "@repo/core/domain/shared/geo";
import type { Survey, SurveyStatus } from "@repo/core/domain/survey/entity";
import { describe, expect, it } from "vitest";
import { A1 } from "../../__tests__/actors";
import { container } from "../../__tests__/container";
import { createFakePlaceDirectory } from "../../__tests__/placeDirectory";
import { cancelSurvey } from "../cancelSurvey";
import { findSurveyAddress } from "../findSurveyAddress";
import { listSurveys } from "../listSurveys";
import { startSurvey } from "../startSurvey";

const { surveys, stores } = repositories;
const S = surveyId(1);
const running = (pageToken: string | null): SurveyStatus => ({
  kind: "running",
  pageToken,
});

/** Adds a survey that has the given version. */
async function addAt(
  version: number,
  status: SurveyStatus,
  overrides: Partial<Survey> = {},
): Promise<Survey> {
  const added = survey(1, { ...overrides, status });
  await surveys.insert(added);
  for (let stored = 1; stored < version; stored += 1) {
    unwrap(await surveys.save(added, stored));
  }
  return { ...added, version };
}

describe("startSurvey", () => {
  const NOW = new Date("2026-12-05T09:00:00Z");
  const start = (lat: number, lng: number, radiusMeters: number, n = 1) =>
    startSurvey({
      container: {
        ...container,
        clock: { now: () => NOW },
        idGenerator: { newId: () => surveyId(n) },
      },
      input: { admin: A1, lat, lng, radiusMeters },
    });

  it("TC-survey-startSurvey-01 starts a survey", async () => {
    expect(await start(35.6467, 139.7101, 1500)).toEqual({
      kind: "Started",
      surveyId: S,
    });
    const started = {
      id: S,
      area: { center: { lat: 35.6467, lng: 139.7101 }, radiusMeters: 1500 },
      startedAt: NOW,
      status: { kind: "running", pageToken: null },
      version: 1,
    };
    expect(await surveys.findById(S)).toEqual(started);
    expect(await surveys.listRunning()).toEqual([started]);
  });

  it.each([
    [
      "TC-survey-startSurvey-02 refuses a radius that is too long",
      35.6467,
      6000,
    ],
    ["refuses a radius that is too short", 35.6467, 99],
    ["refuses a center that is no point", 90.1, 1500],
  ])("%s", async (_, lat, radiusMeters) => {
    expect(await start(lat, 139.7101, radiusMeters)).toEqual({
      kind: "InvalidArea",
    });
    expect(await surveys.listRunning()).toEqual([]);
    expect(await surveys.listRecent(50)).toEqual([]);
  });

  it.each([100, 5000])("takes a radius of %s", async (radiusMeters) => {
    expect(await start(35.6467, 139.7101, radiusMeters)).toMatchObject({
      kind: "Started",
    });
  });

  it("TC-survey-startSurvey-04 starts anew where one failed", async () => {
    const area = unwrap(
      Circle.create({
        center: unwrap(GeoPoint.create({ lat: 35.6467, lng: 139.7101 })),
        radiusMeters: 1500,
      }),
    );
    const failed = await addAt(1, { kind: "failed" }, { area });
    expect(await start(35.6467, 139.7101, 1500, 2)).toEqual({
      kind: "Started",
      surveyId: surveyId(2),
    });
    expect(await surveys.findById(surveyId(2))).toMatchObject({
      area,
      status: { kind: "running", pageToken: null },
    });
    expect(await surveys.findById(S)).toEqual(failed);
  });
});

describe("cancelSurvey", () => {
  const cancel = () =>
    cancelSurvey({ container, input: { admin: A1, surveyId: S } });

  it("TC-survey-cancelSurvey-01 stops a survey and keeps its stores", async () => {
    const X1 = await addStore(
      draftStore(
        1,
        { kind: "awaitingConfirmation", place: place() },
        { name: storeName("X1") },
      ),
    );
    const X2 = await addStore(publishedStore(2, "X2", {}, AWAITING_REVIEW));
    const before = await addAt(3, running("pg-2"));
    expect(await cancel()).toEqual({ kind: "Cancelled" });
    expect(await surveys.findById(S)).toEqual({
      ...before,
      status: { kind: "cancelled" },
      version: 4,
    });
    expect(await surveys.listRunning()).toEqual([]);
    expect(await stores.findById(X1.id)).toEqual(X1);
    expect(await stores.findById(X2.id)).toEqual(X2);
  });

  it("TC-survey-cancelSurvey-02 leaves a completed survey", async () => {
    const before = await addAt(7, { kind: "completed" });
    expect(await cancel()).toEqual({ kind: "NotRunning" });
    expect(await surveys.findById(S)).toEqual(before);
  });

  it("finds no unknown survey", async () => {
    expect(await cancel()).toEqual({ kind: "NotFound" });
  });
});

const KIYAMACHI = "京都府京都市中京区木屋町三条1-2";
const L1 = unwrap(GeoPoint.create({ lat: 35.0091, lng: 135.771 }));
const L2 = unwrap(GeoPoint.create({ lat: 30, lng: 145 }));
const known = createFakePlaceDirectory([], [], { [KIYAMACHI]: L1 });
const unavailable = createFakePlaceDirectory("unavailable");

describe("listSurveys", () => {
  const list = (places = container.places) =>
    listSurveys({ container: { ...container, places }, input: { admin: A1 } });
  const around = (n: number, center: GeoPoint) =>
    survey(n, {
      area: unwrap(Circle.create({ center, radiusMeters: 500 })),
      startedAt: new Date(`2026-11-0${n}T00:00:00Z`),
    });

  it("TC-survey-listSurveys-01 lists the newest first with its state", async () => {
    const on = (n: number, kind: SurveyStatus["kind"]) =>
      survey(n, {
        startedAt: new Date(`2026-11-0${n}T00:00:00Z`),
        status: kind === "running" ? running("pg-1") : { kind },
      });
    for (const each of [
      on(1, "completed"),
      on(2, "cancelled"),
      on(3, "running"),
    ]) {
      await surveys.insert(each);
    }
    const { area } = survey(1);
    expect(await list()).toEqual([
      {
        id: surveyId(3),
        area,
        address: null,
        startedAt: on(3, "running").startedAt,
        status: "running",
      },
      {
        id: surveyId(2),
        area,
        address: null,
        startedAt: on(2, "running").startedAt,
        status: "cancelled",
      },
      {
        id: surveyId(1),
        area,
        address: null,
        startedAt: on(1, "running").startedAt,
        status: "completed",
      },
    ]);
  });

  it("lists 20 at most", async () => {
    for (let n = 1; n <= 21; n += 1) await surveys.insert(survey(n));
    expect(await list()).toHaveLength(20);
  });

  it("TC-survey-listSurveys-02 tells the address near each center", async () => {
    await surveys.insert(around(1, L1));
    await surveys.insert(around(2, L2));
    expect(await list(known)).toMatchObject([
      { id: surveyId(2), address: null },
      { id: surveyId(1), address: KIYAMACHI },
    ]);
  });

  it("TC-survey-listSurveys-03 lists without an address when none can be asked for", async () => {
    await surveys.insert(around(1, L1));
    expect(await list(unavailable)).toMatchObject([
      { id: surveyId(1), address: null },
    ]);
  });
});

describe("findSurveyAddress", () => {
  it.each([
    ["TC-survey-findSurveyAddress-01 finds the address", known, L1, KIYAMACHI],
    ["TC-survey-findSurveyAddress-02 finds none that is far", known, L2, null],
    [
      "TC-survey-findSurveyAddress-03 finds none when it cannot be asked for",
      unavailable,
      L1,
      null,
    ],
  ])("%s", async (_, places, center, expected) => {
    expect(
      await findSurveyAddress({
        container: { ...container, places },
        input: { admin: A1, center },
      }),
    ).toBe(expected);
  });
});
