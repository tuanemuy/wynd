import { env } from "cloudflare:test";
import {
  addStore,
  draftStore,
  mergedStore,
  point,
  publishedStore,
  storeId,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { createSampleMap } from "@repo/core/adapters/map/sampleMap";
import { MAP_ARCHIVE_KEY } from "@repo/core/adapters/r2/mapArchive";
import { installContainerStore } from "@repo/core/application/di/containerStore";
import { createContainer } from "@repo/core/application/di/serverCloudflare";
import type { ServerEnv } from "@repo/core/application/di/serverEnv";
import type { Container } from "@repo/core/application/di/types";
import { Store } from "@repo/core/domain/store/entity";
import { expect, it, vi } from "vitest";
import { Route } from "@/routes/og/$storeId.$revision";

const LOCATION = point(35.0089, 135.7663);
const bindings = env as unknown as ServerEnv;

function serve(container: Container) {
  installContainerStore({ getStore: () => container });
  const { handlers } = (Route.options.server ?? {}) as unknown as {
    handlers: {
      GET(args: {
        params: { storeId: string; revision: string };
      }): Promise<Response>;
    };
  };
  return (storeId: string, revision: string) =>
    handlers.GET({ params: { storeId, revision } });
}

const store = (n: number) => {
  const { place, ...rest } = publishedStore(n, "喫茶 水音");
  return { ...rest, place: { ...place, location: LOCATION } };
};
const putMap = () => env.MAP.put(MAP_ARCHIVE_KEY, createSampleMap([LOCATION]));

it("serves the image for good only under the current revision", async () => {
  await putMap();
  const get = serve(createContainer(bindings));
  const shown = await addStore(store(1));
  await addStore(mergedStore(2, 1));

  const current = await get(shown.id, Store.preview(shown).revision);
  expect(current.status).toBe(200);
  expect(Object.fromEntries(current.headers)).toMatchObject({
    "content-type": "image/png",
    "cache-control": "public, max-age=31536000, immutable",
    "x-content-type-options": "nosniff",
  });
  const bytes = new Uint8Array(await current.arrayBuffer());
  const view = new DataView(bytes.buffer);
  expect([view.getUint32(16), view.getUint32(20)]).toEqual([1200, 630]);

  for (const id of [storeId(1), storeId(2)]) {
    const other = await get(id, "old");
    expect(other.headers.get("Cache-Control")).toBe("public, max-age=300");
    expect(new Uint8Array(await other.arrayBuffer())).toEqual(bytes);
  }
});

it("has no image of a store that is not public", async () => {
  const get = serve(createContainer(bindings));
  const { id } = await addStore(draftStore(3));
  for (const other of [id, "9", ""]) {
    expect((await get(other, "r")).status).toBe(404);
  }
});

it("fails, and keeps nothing, when the map cannot be read", async () => {
  await env.MAP.delete(MAP_ARCHIVE_KEY);
  const error = vi.fn();
  const container = createContainer(bindings);
  const get = serve({
    ...container,
    logger: { ...container.logger, error },
  });
  const shown = await addStore(store(4));
  const response = await get(shown.id, Store.preview(shown).revision);
  expect(response.status).toBe(500);
  expect(response.headers.get("Cache-Control")).toBeNull();
  expect(error).toHaveBeenCalledOnce();
});
