import type { D1Database } from "@cloudflare/workers-types";
import {
  createD1Repositories,
  createD1UnitsOfWork,
} from "@repo/core/adapters/d1/persistence";
import { SystemClock } from "@repo/core/adapters/system/clock";
import { UuidV7Generator } from "@repo/core/adapters/system/idGenerator";
import { content } from "@repo/core/config";
import { ConsoleLogger } from "../ports/logger";
import type { Container } from "./types";

/** The bindings and `[vars]` of the Worker. */
export type ServerEnv = Readonly<{
  DB: D1Database;
  APP_URL: string;
}>;

export function createContainer(env: ServerEnv): Container {
  return {
    config: { ...content, appUrl: env.APP_URL },
    clock: SystemClock,
    idGenerator: UuidV7Generator,
    logger: ConsoleLogger,
    repositories: createD1Repositories(env.DB),
    unitsOfWork: createD1UnitsOfWork(env.DB),
  };
}
