import { Circle, GeoPoint } from "@repo/core/domain/shared/geo";
import { SurveyId } from "@repo/core/domain/shared/id";
import type { Survey } from "@repo/core/domain/survey/entity";
import type { SurveyRepository } from "@repo/core/domain/survey/ports/surveyRepository";
import { ok } from "@repo/core/lib/result";
import { asc, desc, eq } from "drizzle-orm";
import { surveys } from "../schema";
import type { Scope } from "../scope";
import { limitWithin } from "./limit";
import { rehydrate, valid, validVersion } from "./rehydrate";
import { nextVersion } from "./version";

type SurveyRow = typeof surveys.$inferSelect;

const toRow = ({
  id,
  area,
  startedAt,
  status,
  version,
}: Survey): SurveyRow => ({
  id,
  centerLat: area.center.lat,
  centerLng: area.center.lng,
  radiusMeters: area.radiusMeters,
  startedAt,
  status: status.kind,
  pageToken: status.kind === "running" ? status.pageToken : null,
  version,
});

function toSurvey(row: SurveyRow): Survey {
  return rehydrate(
    `survey ${row.id}`,
    row,
    () => ({
      id: SurveyId.create(row.id),
      area: valid(
        Circle.create({
          center: valid(
            GeoPoint.create({ lat: row.centerLat, lng: row.centerLng }),
          ),
          radiusMeters: row.radiusMeters,
        }),
      ),
      startedAt: row.startedAt,
      status:
        row.status === "running"
          ? { kind: row.status, pageToken: row.pageToken }
          : { kind: row.status },
      version: validVersion(row.version),
    }),
    toRow,
  );
}

export function createSurveyRepository(scope: Scope): SurveyRepository {
  return {
    findById: async (id) => {
      const row = await scope.lookup(surveys, { id });
      return row ? toSurvey(row) : null;
    },

    insert: async (survey) =>
      scope.put(surveys, toRow({ ...survey, version: 1 })),

    save: (survey, expectedVersion) =>
      scope.inTurn(`survey ${survey.id}`, async () => {
        const version = nextVersion(
          await scope.lookup(surveys, { id: survey.id }, ["version"]),
          expectedVersion,
        );
        if (!version.ok) return version;
        const saved = { ...survey, version: version.value };
        scope.put(surveys, toRow(saved));
        return ok(saved);
      }),

    listRunning: async () => {
      const rows = await scope.read((db) =>
        db.select().from(surveys).where(eq(surveys.status, "running")),
      );
      return rows.map(toSurvey);
    },

    listRecent: async (limit) => {
      const count = limitWithin(limit, 50);
      const rows = await scope.read((db) =>
        db
          .select()
          .from(surveys)
          .orderBy(desc(surveys.startedAt), asc(surveys.id))
          .limit(count),
      );
      return rows.map(toSurvey);
    },
  };
}
