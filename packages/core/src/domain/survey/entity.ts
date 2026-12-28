import type { Circle } from "@repo/core/domain/shared/geo";
import type { SurveyId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";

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
