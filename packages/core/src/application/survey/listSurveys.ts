import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { Circle } from "@repo/core/domain/shared/geo";
import type { SurveyId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import type { Address } from "@repo/core/domain/store/valueObject";
import type { SurveyStatus } from "@repo/core/domain/survey/entity";
import type { ServiceArgs } from "../types";
import { findSurveyAddress } from "./findSurveyAddress";

const LISTED = 20;

export type SurveyView = Readonly<{
  id: SurveyId;
  area: Circle;
  /** Near the center. `null` when none is known. */
  address: Address | null;
  startedAt: Instant;
  status: SurveyStatus["kind"];
}>;

/** The latest surveys, newest first. */
export async function listSurveys({
  container,
  input: { admin },
}: ServiceArgs<{ admin: AdminActor }>): Promise<readonly SurveyView[]> {
  const surveys = await container.repositories.surveys.listRecent(LISTED);
  return Promise.all(
    surveys.map(async ({ id, area, startedAt, status }) => ({
      id,
      area,
      address: await findSurveyAddress({
        container,
        input: { admin, center: area.center },
      }),
      startedAt,
      status: status.kind,
    })),
  );
}
