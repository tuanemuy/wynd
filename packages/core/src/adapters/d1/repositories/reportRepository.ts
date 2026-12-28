import type { Report } from "@repo/core/domain/report/entity";
import type { ReportRepository } from "@repo/core/domain/report/ports/reportRepository";
import { ReportId, StoreId } from "@repo/core/domain/shared/id";
import { ok } from "@repo/core/lib/result";
import { eq } from "drizzle-orm";
import { reports } from "../schema";
import type { Scope } from "../scope";
import { rehydrate } from "./rehydrate";
import { nextVersion } from "./version";

type ReportRow = typeof reports.$inferSelect;

const toRow = (report: Report): ReportRow => ({
  ...report,
  status: report.status.kind,
});

function toReport(row: ReportRow): Report {
  return rehydrate(`report ${row.id}`, () => ({
    ...row,
    id: ReportId.create(row.id),
    storeId: StoreId.create(row.storeId),
    status: { kind: row.status },
  }));
}

export function createReportRepository(scope: Scope): ReportRepository {
  return {
    findById: async (id) => {
      const row = await scope.read((db) =>
        db.select().from(reports).where(eq(reports.id, id)).get(),
      );
      return row ? toReport(row) : null;
    },

    insert: async (report) =>
      scope.put(reports, toRow({ ...report, version: 1 })),

    save: async (report, expectedVersion) => {
      const version = nextVersion(
        await scope.read((db) =>
          db
            .select({ version: reports.version })
            .from(reports)
            .where(eq(reports.id, report.id))
            .get(),
        ),
        expectedVersion,
      );
      if (!version.ok) return version;
      const saved = { ...report, version: version.value };
      scope.put(reports, toRow(saved));
      return ok(saved);
    },
  };
}
