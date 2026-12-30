import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { NotFound } from "@repo/core/domain/shared/errors";
import type { SurveyId } from "@repo/core/domain/shared/id";
import { type NotRunning, Survey } from "@repo/core/domain/survey/entity";
import type { SurveyTx } from "@repo/core/domain/survey/transaction";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";

export type CancelSurveyResult =
  | Readonly<{ kind: "Cancelled" }>
  | NotRunning
  | NotFound
  | ConflictResult;

/** The stores that the survey made stay. */
export const cancelSurvey = ({
  container: { unitsOfWork },
  input: { surveyId },
}: ServiceArgs<{
  admin: AdminActor;
  surveyId: SurveyId;
}>): Promise<CancelSurveyResult> =>
  runUnitOfWork<SurveyTx, CancelSurveyResult>(
    unitsOfWork.survey,
    async ({ surveys }) => {
      const survey = await surveys.findById(surveyId);
      if (!survey) return { kind: "NotFound" };
      const cancelled = Survey.cancel(survey);
      if (!cancelled.ok) return cancelled.error;
      const saved = await surveys.save(cancelled.value, survey.version);
      // The scope read the survey, so no one can have changed it.
      if (!saved.ok) throw new Error(`Cancelling failed: ${saved.error.kind}`);
      return { kind: "Cancelled" };
    },
  );
