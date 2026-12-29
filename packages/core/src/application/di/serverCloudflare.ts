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
import { createInstagramLinkProfileSource } from "@repo/core/adapters/instagram/linkProfileSource";
import { createR2ImageStorage } from "@repo/core/adapters/r2/imageStorage";
import { createR2MapArchive } from "@repo/core/adapters/r2/mapArchive";
import { createSampleLinkProfileSource } from "@repo/core/adapters/sample/linkProfileSource";
import { SystemClock } from "@repo/core/adapters/system/clock";
import { UuidV7Generator } from "@repo/core/adapters/system/idGenerator";
import { RandomTokenGenerator } from "@repo/core/adapters/system/tokenGenerator";
import { content } from "@repo/core/config";
import type { LinkProfileSource } from "@repo/core/domain/store/ports/linkProfileSource";
import { ConsoleLogger } from "../ports/logger";
import type { Container } from "./types";

/** The bindings, `[vars]` and secrets of the Worker. */
export type ServerEnv = Readonly<{
  DB: D1Database;
  IMAGES: R2Bucket;
  MAP: R2Bucket;
  GUEST_LIMITER: RateLimit;
  INTAKE_LIMITER: RateLimit;
  APP_URL: string;
  /** "instagram", or "sample" for made-up accounts on a local machine. */
  LINK_PROFILE_SOURCE: string;
  /** Secrets, for "instagram". */
  INSTAGRAM_USER_ID?: string;
  INSTAGRAM_ACCESS_TOKEN?: string;
}>;

const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

/** Throws for a setting that would answer with made-up data once deployed. */
function linkProfileSourceOf(env: ServerEnv): LinkProfileSource {
  const { INSTAGRAM_USER_ID, INSTAGRAM_ACCESS_TOKEN } = env;
  switch (env.LINK_PROFILE_SOURCE) {
    case "sample":
      if (!LOCAL_HOSTS.includes(new URL(env.APP_URL).hostname)) {
        throw new Error('LINK_PROFILE_SOURCE "sample" is only for local use');
      }
      return createSampleLinkProfileSource();
    case "instagram":
      if (!INSTAGRAM_USER_ID || !INSTAGRAM_ACCESS_TOKEN) {
        throw new Error(
          "INSTAGRAM_USER_ID and INSTAGRAM_ACCESS_TOKEN are not set",
        );
      }
      return createInstagramLinkProfileSource(
        { userId: INSTAGRAM_USER_ID, accessToken: INSTAGRAM_ACCESS_TOKEN },
        ConsoleLogger,
      );
    default:
      throw new Error('LINK_PROFILE_SOURCE is not "instagram" or "sample"');
  }
}

export function createContainer(env: ServerEnv): Container {
  return {
    config: { ...content, appUrl: env.APP_URL },
    clock: SystemClock,
    idGenerator: UuidV7Generator,
    tokenGenerator: RandomTokenGenerator,
    logger: ConsoleLogger,
    guestLimiter: createRateLimiter(env.GUEST_LIMITER),
    intakeLimiter: createRateLimiter(env.INTAKE_LIMITER),
    images: createR2ImageStorage(env.IMAGES),
    profiles: linkProfileSourceOf(env),
    places: createD1PlaceDirectory(env.DB, ConsoleLogger),
    mapArchive: createR2MapArchive(env.MAP),
    repositories: createD1Repositories(env.DB),
    unitsOfWork: createD1UnitsOfWork(env.DB),
  };
}
