import { createSampleMap } from "@repo/core/adapters/map/sampleMap";
import { MAP_ARCHIVE_KEY } from "@repo/core/adapters/r2/mapArchive";
import {
  createContainer,
  type ServerEnv,
} from "@repo/core/application/di/serverCloudflare";
import { Memo, VisitId } from "@repo/core/domain/bookmark/valueObject";
import { UserId } from "@repo/core/domain/shared/id";
import {
  COUNTS,
  CROWDED_TOWN,
  SAMPLE_USERS,
  STORES,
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

/**
 * `PUT /{key}` stores an image, `POST /data` runs the statements that load the
 * locations or the places, and `POST /` does everything else.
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
      createSampleMap([TOWN, TOWN_WITHOUT_PHOTOS, CROWDED_TOWN]),
    );
    await saveStores(env);
    await saveCounts(env);
    await saveSampleUsers(env);
    return new Response(`Seeded ${STORES.length} stores`);
  },
};
