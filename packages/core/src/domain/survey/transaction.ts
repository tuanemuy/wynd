import type { StoreTx } from "@repo/core/domain/store/transaction";
import type { SurveyRepository } from "./ports/surveyRepository";

/** Holds what `StoreTx` holds, so the services of Store accept it. */
export type SurveyTx = StoreTx & Readonly<{ surveys: SurveyRepository }>;
