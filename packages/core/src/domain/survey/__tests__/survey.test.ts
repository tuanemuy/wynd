import { Circle, GeoPoint } from "@repo/core/domain/shared/geo";
import { SurveyId } from "@repo/core/domain/shared/id";
import { describe, expect, it } from "vitest";
import { CandidateScreening } from "../candidateScreening";
import { Survey, type SurveyStatus } from "../entity";

const valid = <T>(result: { ok: true; value: T } | { ok: false }): T => {
  if (!result.ok) throw new Error("invalid");
  return result.value;
};
const area = valid(
  Circle.create({
    center: valid(GeoPoint.create({ lat: 35, lng: 135 })),
    radiusMeters: 500,
  }),
);
const NOW = new Date("2026-12-05T09:00:00Z");
const survey = (status: SurveyStatus): Survey => ({
  ...Survey.start(SurveyId.create("S"), area, NOW),
  status,
});
const onPage = (pageToken: string | null) =>
  survey({ kind: "running", pageToken });

describe("Survey", () => {
  it("starts on the first page", () => {
    expect(Survey.start(SurveyId.create("S"), area, NOW)).toEqual({
      id: "S",
      area,
      startedAt: NOW,
      status: { kind: "running", pageToken: null },
      version: 1,
    });
  });

  it("goes on while there are pages, and then is completed", () => {
    expect(Survey.advance(onPage(null), "p2")).toEqual({
      ok: true,
      value: onPage("p2"),
    });
    expect(Survey.advance(onPage("p2"), null)).toEqual({
      ok: true,
      value: survey({ kind: "completed" }),
    });
  });

  it.each(["completed", "cancelled", "failed"] as const)("stays %s", (kind) => {
    const ended = survey({ kind });
    const refused = { ok: false, error: { kind: "NotRunning" } };
    expect(Survey.advance(ended, "p2")).toEqual(refused);
    expect(Survey.fail(ended)).toEqual(refused);
    expect(Survey.cancel(ended)).toEqual(refused);
    expect(Survey.isCurrentStep(ended, null)).toBe(false);
  });

  it("takes only a step on the page that it is on", () => {
    expect(Survey.isCurrentStep(onPage("p2"), "p2")).toBe(true);
    expect(Survey.isCurrentStep(onPage(null), null)).toBe(true);
    expect(Survey.isCurrentStep(onPage("p2"), null)).toBe(false);
    expect(Survey.isCurrentStep(onPage("p2"), "p1")).toBe(false);
  });
});

describe("CandidateScreening", () => {
  const screen = (...links: string[]) => {
    const result = CandidateScreening.screen({ links });
    return result.kind === "skip"
      ? result.kind
      : [result.primary, ...result.extra].map(({ key }) => key);
  };

  it("skips a place without a link that can be read", () => {
    expect(screen()).toBe("skip");
    expect(screen("tel:0312345678", "")).toBe("skip");
  });

  it("puts the first account of Instagram before the other links", () => {
    expect(
      screen(
        "https://a.example",
        "tel:1",
        "https://instagram.com/one",
        "https://x.com/two",
        "https://instagram.com/three",
      ),
    ).toEqual([
      "instagram:one",
      "website:a.example",
      "x:two",
      "instagram:three",
    ]);
  });

  it("takes the first link where there is no account of Instagram", () => {
    expect(screen("https://a.example", "https://x.com/two")).toEqual([
      "website:a.example",
      "x:two",
    ]);
  });
});
