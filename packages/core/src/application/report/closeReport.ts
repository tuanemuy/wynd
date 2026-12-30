import type { AlreadyClosed, Report } from "@repo/core/domain/report/entity";
import type { ReportTx } from "@repo/core/domain/report/transaction";
import type { NotFound } from "@repo/core/domain/shared/errors";
import type { ReportId } from "@repo/core/domain/shared/id";
import type { UnitOfWork } from "@repo/core/domain/shared/ports/unitOfWork";
import type { Result } from "@repo/core/lib/result";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";

export type CloseReportError = AlreadyClosed | NotFound | ConflictResult;

/** Closes a report in the given way. Returns `closed` when it did. */
export function closeReport<T>(
  unitOfWork: UnitOfWork<ReportTx>,
  reportId: ReportId,
  close: (report: Report) => Result<Report, AlreadyClosed>,
  closed: T,
): Promise<T | CloseReportError> {
  return runUnitOfWork<ReportTx, T | CloseReportError>(
    unitOfWork,
    async ({ reports }) => {
      const report = await reports.findById(reportId);
      if (!report) return { kind: "NotFound" };
      const next = close(report);
      if (!next.ok) return next.error;
      const saved = await reports.save(next.value, report.version);
      // The scope read the report, so no one can have changed it.
      if (!saved.ok) throw new Error(`Closing failed: ${saved.error.kind}`);
      return closed;
    },
  );
}
