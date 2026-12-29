import type {
  NotFound,
  VersionConflict,
} from "@repo/core/domain/shared/errors";
import type { ReportId, StoreId } from "@repo/core/domain/shared/id";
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
  /**
   * The open reports, oldest first, then by id. `limit` is 1 to 100.
   * `nextCursor` reads on after the last report, whatever became of it, and is
   * `null` when there are no more.
   */
  listOpen(
    cursor: string | null,
    limit: number,
  ): Promise<
    Readonly<{ reports: readonly Report[]; nextCursor: string | null }>
  >;
  /** Those of 1 to 100 stores, in the same order. */
  listOpenByStores(storeIds: readonly StoreId[]): Promise<readonly Report[]>;
}
