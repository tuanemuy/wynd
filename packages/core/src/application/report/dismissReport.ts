import { Report } from "@repo/core/domain/report/entity";
import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { ReportId } from "@repo/core/domain/shared/id";
import type { ServiceArgs } from "../types";
import { type CloseReportError, closeReport } from "./closeReport";

export type DismissReportResult =
  | Readonly<{ kind: "Dismissed" }>
  | CloseReportError;

export const dismissReport = ({
  container: { unitsOfWork },
  input: { reportId },
}: ServiceArgs<{
  admin: AdminActor;
  reportId: ReportId;
}>): Promise<DismissReportResult> =>
  closeReport(unitsOfWork.report, reportId, Report.dismiss, {
    kind: "Dismissed",
  });
