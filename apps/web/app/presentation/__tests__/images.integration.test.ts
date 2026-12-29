import { env } from "cloudflare:test";
import { installContainerStore } from "@repo/core/application/di/containerStore";
import { createContainer } from "@repo/core/application/di/serverCloudflare";
import type { ServerEnv } from "@repo/core/application/di/serverEnv";
import { expect, it } from "vitest";
import { Route } from "@/routes/images/$key";

const container = createContainer(env as unknown as ServerEnv);
installContainerStore({ getStore: () => container });

const read = async (path: string): Promise<Response> => {
  const { handlers } = (Route.options.server ?? {}) as unknown as {
    handlers: {
      GET(args: { params: { key: string } }): Promise<Response>;
    };
  };
  const [, , key = ""] = path.split("/");
  return handlers.GET({ params: { key: decodeURIComponent(key) } });
};

it("TC-ports-imageStorage-15 serves an image to everyone", async () => {
  const bytes = new Uint8Array(1024);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const put = await container.images.put(bytes, "image/png");
  if (!put.ok) throw new Error(put.error.kind);
  const response = await read(container.images.publicUrl(put.value));
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toBe("image/png");
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
});
