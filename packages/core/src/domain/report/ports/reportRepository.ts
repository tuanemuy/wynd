import type {
  NotFound,
  VersionConflict,
} from "@repo/core/domain/shared/errors";
import type { ReportId } from "@repo/core/domain/shared/id";
import type { Result } from "@repo/core/lib/result";
import type { Report } from "../entity";

/** The caller makes sure that the store of a report exists. */
export interface ReportRepository {
  findById(id: ReportId): Promise<Report | null>;
  /** Stores version 1, whatever `report.version` is. */
  insert(report: Report): Promise<void>;
  /** Returns the report as saved, with its new version. */
  save(
    report: Report,
    expectedVersion: number,
  ): Promise<Result<Report, VersionConflict | NotFound>>;
}
