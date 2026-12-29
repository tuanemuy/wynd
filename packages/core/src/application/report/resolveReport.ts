import { Report } from "@repo/core/domain/report/entity";
import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { ReportId } from "@repo/core/domain/shared/id";
import type { ServiceArgs } from "../types";
import { type CloseReportError, closeReport } from "./closeReport";

export type ResolveReportResult =
  | Readonly<{ kind: "Resolved" }>
  | CloseReportError;

export const resolveReport = ({
  container: { unitsOfWork },
  input: { reportId },
}: ServiceArgs<{
  admin: AdminActor;
  reportId: ReportId;
}>): Promise<ResolveReportResult> =>
  closeReport(unitsOfWork.report, reportId, Report.resolve, {
    kind: "Resolved",
  });
