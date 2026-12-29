import type {
  D1Database,
  R2Bucket,
  RateLimit,
} from "@cloudflare/workers-types";
import { createRateLimiter } from "@repo/core/adapters/cloudflare/rateLimiter";
import {
  createD1Repositories,
  createD1UnitsOfWork,
} from "@repo/core/adapters/d1/persistence";
import { createD1PlaceDirectory } from "@repo/core/adapters/d1/placeDirectory";
import { createR2ImageStorage } from "@repo/core/adapters/r2/imageStorage";
import { createR2MapArchive } from "@repo/core/adapters/r2/mapArchive";
import { SystemClock } from "@repo/core/adapters/system/clock";
import { UuidV7Generator } from "@repo/core/adapters/system/idGenerator";
import { RandomTokenGenerator } from "@repo/core/adapters/system/tokenGenerator";
import { content } from "@repo/core/config";
import { ConsoleLogger } from "../ports/logger";
import type { Container } from "./types";

/** The bindings and `[vars]` of the Worker. */
export type ServerEnv = Readonly<{
  DB: D1Database;
  IMAGES: R2Bucket;
  MAP: R2Bucket;
  GUEST_LIMITER: RateLimit;
  APP_URL: string;
}>;

export function createContainer(env: ServerEnv): Container {
  return {
    config: { ...content, appUrl: env.APP_URL },
    clock: SystemClock,
    idGenerator: UuidV7Generator,
    tokenGenerator: RandomTokenGenerator,
    logger: ConsoleLogger,
    guestLimiter: createRateLimiter(env.GUEST_LIMITER),
    images: createR2ImageStorage(env.IMAGES),
    places: createD1PlaceDirectory(env.DB, ConsoleLogger),
    mapArchive: createR2MapArchive(env.MAP),
    repositories: createD1Repositories(env.DB),
    unitsOfWork: createD1UnitsOfWork(env.DB),
  };
}
