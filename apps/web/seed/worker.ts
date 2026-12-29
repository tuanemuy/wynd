import { createSampleMap } from "@repo/core/adapters/map/sampleMap";
import { MAP_ARCHIVE_KEY } from "@repo/core/adapters/r2/mapArchive";
import {
  createContainer,
  type ServerEnv,
} from "@repo/core/application/di/serverCloudflare";
import { Email } from "@repo/core/domain/account/valueObject";
import { Memo, VisitId } from "@repo/core/domain/bookmark/valueObject";
import { Report } from "@repo/core/domain/report/entity";
import { Circle, GeoPoint } from "@repo/core/domain/shared/geo";
import {
  ReportId,
  StoreId,
  SurveyId,
  UserId,
} from "@repo/core/domain/shared/id";
import { Survey } from "@repo/core/domain/survey/entity";
import {
  COUNTS,
  CROWDED_TOWN,
  HARBOR,
  REPORTS,
  SAMPLE_ADMIN,
  SAMPLE_USERS,
  STORES,
  SURVEYS,
  TOWN,
  TOWN_WITHOUT_PHOTOS,
} from "./stores";

const SAVED_AT = new Date("2026-01-02T00:00:00.000Z");

async function saveStores(env: ServerEnv): Promise<void> {
  const { stores } = createContainer(env).repositories;
  for (const store of STORES) {
    const stored = await stores.findById(store.id);
    const saved = await stores.save(store, stored?.version ?? null);
    if (!saved.ok) {
      throw new Error(`${store.id}: ${JSON.stringify(saved.error)}`);
    }
  }
}

async function saveCounts(env: ServerEnv): Promise<void> {
  const { users, saves } = createContainer(env).repositories;
  const people = Math.max(...COUNTS.map(({ saved }) => saved));
  for (let i = 1; i <= people; i++) {
    const userId = UserId.create(`seed-user-${i}`);
    if (!(await users.findById(userId))) {
      await users.insert({ kind: "guest", id: userId, createdAt: SAVED_AT });
    }
    for (const { storeId, saved, visited } of COUNTS) {
      if (i > saved || (await saves.find(userId, storeId))) continue;
      const visits =
        i <= visited
          ? [{ id: VisitId.create(`seed-visit-${i}`), visitedAt: SAVED_AT }]
          : [];
      await saves.insert({
        userId,
        storeId,
        savedAt: SAVED_AT,
        visits,
        memo: null,
      });
    }
  }
}

async function saveSampleUsers(env: ServerEnv): Promise<void> {
  const { repositories, tokenGenerator } = createContainer(env);
  const { users, sessions, saves } = repositories;
  for (const { id, token, saves: samples } of SAMPLE_USERS) {
    const userId = UserId.create(id);
    if (!(await users.findById(userId))) {
      await users.insert({ kind: "guest", id: userId, createdAt: SAVED_AT });
    }
    const tokenHash = tokenGenerator.hash(token);
    if (!(await sessions.find(tokenHash))) {
      await sessions.insert({ tokenHash, userId, createdAt: SAVED_AT });
    }
    for (const { storeId, savedAt, visitedAt = [], memo } of samples) {
      const parsed = Memo.parse(memo ?? "");
      if (!parsed.ok) throw new Error(`Invalid memo of ${id}`);
      await saves.delete(userId, storeId);
      await saves.insert({
        userId,
        storeId,
        savedAt,
        visits: visitedAt.map((date) => ({
          id: VisitId.create(`${id}-${storeId}-${date.getTime()}`),
          visitedAt: date,
        })),
        memo: parsed.value,
      });
    }
  }
}

async function saveAdmin(env: ServerEnv): Promise<void> {
  const { repositories, tokenGenerator } = createContainer(env);
  const { users, sessions, reports } = repositories;
  const userId = UserId.create(SAMPLE_ADMIN.id);
  if (!(await users.findById(userId))) {
    const email = Email.parse(SAMPLE_ADMIN.email);
    if (!email.ok) throw new Error("Invalid email of the sample admin");
    const inserted = await users.insert({
      kind: "member",
      id: userId,
      email: email.value,
      role: "admin",
      createdAt: SAVED_AT,
    });
    if (!inserted.ok) throw new Error("The sample admin exists already");
  }
  const tokenHash = tokenGenerator.hash(SAMPLE_ADMIN.token);
  if (!(await sessions.find(tokenHash))) {
    await sessions.insert({ tokenHash, userId, createdAt: SAVED_AT });
  }
  for (const { id, storeId, kind, createdAt } of REPORTS) {
    const report = Report.submit(
      ReportId.create(id),
      StoreId.create(storeId),
      kind,
      createdAt,
    );
    const stored = await reports.findById(report.id);
    if (!stored) await reports.insert(report);
    else if (stored.status.kind !== "open") {
      await reports.save(report, stored.version);
    }
  }
}

async function saveSurveys(env: ServerEnv): Promise<void> {
  const { surveys } = createContainer(env).repositories;
  for (const { id, center, radiusMeters, startedAt, status } of SURVEYS) {
    const point = GeoPoint.create(center);
    if (!point.ok) throw new Error(`Invalid center of ${id}`);
    const area = Circle.create({ center: point.value, radiusMeters });
    if (!area.ok) throw new Error(`Invalid radius of ${id}`);
    const survey = {
      ...Survey.start(SurveyId.create(id), area.value, startedAt),
      status,
    };
    const stored = await surveys.findById(survey.id);
    if (stored) await surveys.save(survey, stored.version);
    else await surveys.insert(survey);
  }
}

/**
 * `PUT /{key}` stores an image, `POST /data` runs the statements that load the
 * locations, the places or the addresses, and `POST /` does everything else.
 */
export default {
  async fetch(request: Request, env: ServerEnv): Promise<Response> {
    const key = new URL(request.url).pathname.slice(1);
    if (request.method === "PUT") {
      await env.IMAGES.put(key, await request.arrayBuffer());
      return new Response();
    }
    if (key === "data") {
      const statements: string[] = await request.json();
      await env.DB.batch(
        statements.map((statement) => env.DB.prepare(statement)),
      );
      return new Response();
    }
    await env.MAP.put(
      MAP_ARCHIVE_KEY,
      createSampleMap([TOWN, TOWN_WITHOUT_PHOTOS, CROWDED_TOWN, HARBOR]),
    );
    await saveStores(env);
    await saveCounts(env);
    await saveSampleUsers(env);
    await saveAdmin(env);
    await saveSurveys(env);
    return new Response(`Seeded ${STORES.length} stores`);
  },
};
