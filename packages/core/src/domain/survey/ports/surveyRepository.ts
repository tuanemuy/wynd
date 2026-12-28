import type {
  NotFound,
  VersionConflict,
} from "@repo/core/domain/shared/errors";
import type { SurveyId } from "@repo/core/domain/shared/id";
import type { Result } from "@repo/core/lib/result";
import type { Survey } from "../entity";

export interface SurveyRepository {
  findById(id: SurveyId): Promise<Survey | null>;
  /** Stores version 1, whatever `survey.version` is. */
  insert(survey: Survey): Promise<void>;
  /** Returns the survey as saved, with its new version. */
  save(
    survey: Survey,
    expectedVersion: number,
  ): Promise<Result<Survey, VersionConflict | NotFound>>;
}
