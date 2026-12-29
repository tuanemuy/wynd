import type { Report } from "@repo/core/domain/report/entity";
import type { ReportRepository } from "@repo/core/domain/report/ports/reportRepository";
import { ReportId, StoreId } from "@repo/core/domain/shared/id";
import { ok } from "@repo/core/lib/result";
import { and, eq, inArray, sql } from "drizzle-orm";
import { reports } from "../schema";
import type { Scope } from "../scope";
import { after, oldestFirst, toPage } from "./cursor";
import { limitWithin } from "./limit";
import { rehydrate, validVersion } from "./rehydrate";
import { nextVersion } from "./version";

type ReportRow = typeof reports.$inferSelect;

const toRow = (report: Report): ReportRow => ({
  ...report,
  status: report.status.kind,
});

function toReport(row: ReportRow): Report {
  return rehydrate(
    `report ${row.id}`,
    row,
    () => ({
      ...row,
      id: ReportId.create(row.id),
      storeId: StoreId.create(row.storeId),
      status: { kind: row.status },
      version: validVersion(row.version),
    }),
    toRow,
  );
}

const isOpen = eq(reports.status, "open");

export function createReportRepository(scope: Scope): ReportRepository {
  return {
    findById: async (id) => {
      const row = await scope.lookup(reports, { id });
      return row ? toReport(row) : null;
    },

    insert: async (report) =>
      scope.put(reports, toRow({ ...report, version: 1 })),

    save: (report, expectedVersion) =>
      scope.inTurn(`report ${report.id}`, async () => {
        const version = nextVersion(
          await scope.lookup(reports, { id: report.id }, ["version"]),
          expectedVersion,
        );
        if (!version.ok) return version;
        const saved = { ...report, version: version.value };
        scope.put(reports, toRow(saved));
        return ok(saved);
      }),

    listOpen: async (cursor, limit) => {
      const count = limitWithin(limit, 100);
      const found = await scope.read((db) =>
        db
          .select()
          .from(reports)
          .where(and(isOpen, after(reports, cursor)))
          .orderBy(...oldestFirst(reports))
          .limit(count + 1),
      );
      const { rows, nextCursor } = toPage(found, count);
      return { reports: rows.map(toReport), nextCursor };
    },

    listOpenByStores: async (storeIds) => {
      limitWithin(storeIds.length, 100);
      const rows = await scope.read((db) =>
        db
          .select()
          .from(reports)
          .where(
            and(
              isOpen,
              // A statement has at most 100 parameters.
              inArray(
                reports.storeId,
                sql`(SELECT value FROM json_each(${JSON.stringify(storeIds)}))`,
              ),
            ),
          )
          .orderBy(...oldestFirst(reports)),
      );
      return rows.map(toReport);
    },
  };
}
