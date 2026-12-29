import type { Circle } from "@repo/core/domain/shared/geo";
import type { SurveyId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import { err, ok, type Result } from "@repo/core/lib/result";

export type SurveyStatus = Readonly<
  | { kind: "running"; pageToken: string | null }
  | { kind: "completed" }
  | { kind: "cancelled" }
  | { kind: "failed" }
>;

export type Survey = Readonly<{
  id: SurveyId;
  area: Circle;
  startedAt: Instant;
  status: SurveyStatus;
  /** Set by `SurveyRepository`. */
  version: number;
}>;

/** The survey was completed, cancelled or failed, and stays so. */
export type NotRunning = Readonly<{ kind: "NotRunning" }>;

const moveOn = (
  survey: Survey,
  status: SurveyStatus,
): Result<Survey, NotRunning> =>
  survey.status.kind === "running"
    ? ok({ ...survey, status })
    : err({ kind: "NotRunning" });

export const Survey = {
  start: (id: SurveyId, area: Circle, now: Instant): Survey => ({
    id,
    area,
    startedAt: now,
    status: { kind: "running", pageToken: null },
    version: 1,
  }),

  /** `null` stands for no more pages. */
  advance: (survey: Survey, nextPageToken: string | null) =>
    moveOn(
      survey,
      nextPageToken === null
        ? { kind: "completed" }
        : { kind: "running", pageToken: nextPageToken },
    ),

  /** The search of places could not be reached. */
  fail: (survey: Survey) => moveOn(survey, { kind: "failed" }),

  cancel: (survey: Survey) => moveOn(survey, { kind: "cancelled" }),

  /**
   * Whether the result of a step on that page may be written. It may not after
   * the survey was cancelled, or when another step was done with the page first.
   */
  isCurrentStep: ({ status }: Survey, pageToken: string | null): boolean =>
    status.kind === "running" && status.pageToken === pageToken,
};
