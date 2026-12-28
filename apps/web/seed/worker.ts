import {
  createContainer,
  type ServerEnv,
} from "@repo/core/application/di/serverCloudflare";
import { VisitId } from "@repo/core/domain/bookmark/valueObject";
import { UserId } from "@repo/core/domain/shared/id";
import { COUNTS, STORES } from "./stores";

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

/** `PUT /{key}` stores an image, and `POST /` everything else. */
export default {
  async fetch(request: Request, env: ServerEnv): Promise<Response> {
    if (request.method === "PUT") {
      const key = new URL(request.url).pathname.slice(1);
      await env.IMAGES.put(key, await request.arrayBuffer());
      return new Response();
    }
    await saveStores(env);
    await saveCounts(env);
    return new Response(`Seeded ${STORES.length} stores`);
  },
};
