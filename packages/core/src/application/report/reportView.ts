import type { Report, ReportKind } from "@repo/core/domain/report/entity";
import type { ReportId, StoreId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";

export type ReportView = Readonly<{
  id: ReportId;
  /** It may have been merged into another one since. */
  storeId: StoreId;
  kind: ReportKind;
  createdAt: Instant;
}>;

export const toReportView = ({
  id,
  storeId,
  kind,
  createdAt,
}: Report): ReportView => ({ id, storeId, kind, createdAt });
