import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { Circle } from "@repo/core/domain/shared/geo";
import type { SurveyId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import type { SurveyStatus } from "@repo/core/domain/survey/entity";
import type { ServiceArgs } from "../types";

const LISTED = 20;

export type SurveyView = Readonly<{
  id: SurveyId;
  area: Circle;
  startedAt: Instant;
  status: SurveyStatus["kind"];
}>;

/** The latest surveys, newest first. */
export async function listSurveys({
  container: { repositories },
}: ServiceArgs<{ admin: AdminActor }>): Promise<readonly SurveyView[]> {
  const surveys = await repositories.surveys.listRecent(LISTED);
  return surveys.map(({ id, area, startedAt, status }) => ({
    id,
    area,
    startedAt,
    status: status.kind,
  }));
}
