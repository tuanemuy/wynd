import type { ReportId, StoreId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";

export const REPORT_KINDS = [
  "closed",
  "wrongInfo",
  "notAStore",
  "other",
] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export const REPORT_STATUSES = ["open", "resolved", "dismissed"] as const;

export type Report = Readonly<{
  id: ReportId;
  storeId: StoreId;
  kind: ReportKind;
  createdAt: Instant;
  status: Readonly<{ kind: (typeof REPORT_STATUSES)[number] }>;
  /** Set by `ReportRepository`. */
  version: number;
}>;
