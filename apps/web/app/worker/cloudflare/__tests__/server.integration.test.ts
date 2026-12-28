import { env } from "cloudflare:test";
import { getContainer } from "@repo/core/application/di/containerStore";
import type { ServerEnv } from "@repo/core/application/di/serverCloudflare";
import { UserId } from "@repo/core/domain/shared/id";
import { describe, expect, it, vi } from "vitest";
import worker from "../../../server.cloudflare";

const USER_ID = UserId.create("00000000-0000-4000-8000-000000000001");

// TanStack Start's entry needs its build pipeline, so a stand-in uses the
// container the way a request would.
vi.mock("@tanstack/react-start/server-entry", () => ({
  default: {
    fetch: async () => {
      const { config, clock, repositories } = await getContainer();
      await repositories.users.insert({
        kind: "guest",
        id: USER_ID,
        createdAt: clock.now(),
      });
      const user = await repositories.users.findById(USER_ID);
      return Response.json({ appUrl: config.appUrl, kind: user?.kind });
    },
  },
}));

const workerEnv = env as unknown as ServerEnv;

describe("server.cloudflare", () => {
  it("fetch serves within a container over the Worker's bindings", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/"),
      workerEnv,
    );
    expect(await response.json()).toEqual({
      appUrl: "http://localhost:3000",
      kind: "guest",
    });
  });

  it("scheduled hands the cron that fired to the schedule", async () => {
    await expect(
      worker.scheduled(
        { cron: "never" } as Parameters<typeof worker.scheduled>[0],
        workerEnv,
      ),
    ).rejects.toThrow('No job is scheduled for "never"');
  });
});
