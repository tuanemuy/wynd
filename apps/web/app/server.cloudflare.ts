// `node:async_hooks` lives here and not in `containerStore.ts`, which server
// functions import, so that it does not reach the client bundle.
import { AsyncLocalStorage } from "node:async_hooks";
import type { ScheduledController } from "@cloudflare/workers-types";
import { installContainerStore } from "@repo/core/application/di/containerStore";
import { createContainer } from "@repo/core/application/di/serverCloudflare";
import type { ServerEnv } from "@repo/core/application/di/serverEnv";
import type { Container } from "@repo/core/application/di/types";
import { default as defaultEntry } from "@tanstack/react-start/server-entry";
import { handleScheduled } from "@/worker/cloudflare/handlers";

// SSR and RSC are separate module graphs in the same isolate; pin the
// ALS on `globalThis` (and on `import.meta.hot.data` for HMR) so both
// resolve the same store.
const ALS_SYMBOL: unique symbol = Symbol.for("@wynd/request-als") as never;
type AlsHotData = { als?: AsyncLocalStorage<Container> };
type AlsGlobalSlot = { [ALS_SYMBOL]?: AsyncLocalStorage<Container> };
const alsHotData: AlsHotData = (import.meta.hot?.data ?? {}) as AlsHotData;
const alsGlobal = globalThis as unknown as AlsGlobalSlot;
const storage =
  alsGlobal[ALS_SYMBOL] ?? alsHotData.als ?? new AsyncLocalStorage<Container>();
alsGlobal[ALS_SYMBOL] = storage;
if (import.meta.hot) {
  (import.meta.hot.data as AlsHotData).als = storage;
}
installContainerStore({ getStore: () => storage.getStore() });

export default {
  async fetch(request: Request, env: ServerEnv): Promise<Response> {
    return storage.run(createContainer(env), async () =>
      defaultEntry.fetch(request),
    );
  },
  async scheduled(
    controller: ScheduledController,
    env: ServerEnv,
  ): Promise<void> {
    await handleScheduled(controller, createContainer(env));
  },
};
