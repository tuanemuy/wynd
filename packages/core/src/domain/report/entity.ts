import type { ReportId, StoreId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import { err, ok, type Result } from "@repo/core/lib/result";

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

/** A closed report stays closed. */
export type AlreadyClosed = Readonly<{ kind: "AlreadyClosed" }>;

const close = (
  report: Report,
  kind: "resolved" | "dismissed",
): Result<Report, AlreadyClosed> =>
  report.status.kind === "open"
    ? ok({ ...report, status: { kind } })
    : err({ kind: "AlreadyClosed" });

export const Report = {
  submit: (
    id: ReportId,
    storeId: StoreId,
    kind: ReportKind,
    now: Instant,
  ): Report => ({
    id,
    storeId,
    kind,
    createdAt: now,
    status: { kind: "open" },
    version: 1,
  }),

  /** The store was put right. */
  resolve: (report: Report) => close(report, "resolved"),

  /** There was nothing to put right. */
  dismiss: (report: Report) => close(report, "dismissed"),
};
