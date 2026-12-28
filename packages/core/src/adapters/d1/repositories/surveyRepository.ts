import { Circle, GeoPoint } from "@repo/core/domain/shared/geo";
import { SurveyId } from "@repo/core/domain/shared/id";
import type { Survey } from "@repo/core/domain/survey/entity";
import type { SurveyRepository } from "@repo/core/domain/survey/ports/surveyRepository";
import { ok } from "@repo/core/lib/result";
import { eq } from "drizzle-orm";
import { surveys } from "../schema";
import type { Scope } from "../scope";
import { rehydrate, valid } from "./rehydrate";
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
  return rehydrate(`survey ${row.id}`, () => ({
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
    version: row.version,
  }));
}

export function createSurveyRepository(scope: Scope): SurveyRepository {
  return {
    findById: async (id) => {
      const row = await scope.read((db) =>
        db.select().from(surveys).where(eq(surveys.id, id)).get(),
      );
      return row ? toSurvey(row) : null;
    },

    insert: async (survey) =>
      scope.put(surveys, toRow({ ...survey, version: 1 })),

    save: async (survey, expectedVersion) => {
      const version = nextVersion(
        await scope.read((db) =>
          db
            .select({ version: surveys.version })
            .from(surveys)
            .where(eq(surveys.id, survey.id))
            .get(),
        ),
        expectedVersion,
      );
      if (!version.ok) return version;
      const saved = { ...survey, version: version.value };
      scope.put(surveys, toRow(saved));
      return ok(saved);
    },
  };
}
