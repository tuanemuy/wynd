/// <reference path="./wasm.d.ts" />
import type {
  D1Database,
  Fetcher,
  R2Bucket,
  RateLimit,
  SendEmail,
} from "@cloudflare/workers-types";
import webpDecoder from "@jsquash/webp/codec/dec/webp_dec.wasm";
import { createAssetReader } from "@repo/core/adapters/cloudflare/assets";
import { createCloudflareMailer } from "@repo/core/adapters/cloudflare/mailer";
import { createRateLimiter } from "@repo/core/adapters/cloudflare/rateLimiter";
import {
  createD1Repositories,
  createD1UnitsOfWork,
} from "@repo/core/adapters/d1/persistence";
import { createD1PlaceDirectory } from "@repo/core/adapters/d1/placeDirectory";
import { createInstagramLinkProfileSource } from "@repo/core/adapters/instagram/linkProfileSource";
import { createInstagramOwnerIdentityProvider } from "@repo/core/adapters/instagram/ownerIdentityProvider";
import { NoLinkProfileSource } from "@repo/core/adapters/none/linkProfileSource";
import { createNoOwnerIdentityProvider } from "@repo/core/adapters/none/ownerIdentityProvider";
import { createPreviewRenderer } from "@repo/core/adapters/preview/previewRenderer";
import { createR2ImageStorage } from "@repo/core/adapters/r2/imageStorage";
import { createR2MapArchive } from "@repo/core/adapters/r2/mapArchive";
import { createSampleLinkProfileSource } from "@repo/core/adapters/sample/linkProfileSource";
import {
  createSampleMailbox,
  type SampleMailbox,
} from "@repo/core/adapters/sample/mailer";
import {
  createSampleOwnerIdentities,
  type SampleOwnerIdentities,
} from "@repo/core/adapters/sample/ownerIdentityProvider";
import { SystemClock } from "@repo/core/adapters/system/clock";
import { UuidV7Generator } from "@repo/core/adapters/system/idGenerator";
import { RandomTokenGenerator } from "@repo/core/adapters/system/tokenGenerator";
import { content } from "@repo/core/config";
import type { LinkProfileSource } from "@repo/core/domain/store/ports/linkProfileSource";
import { ownerCallbackUrlOf } from "@repo/core/lib/ownerUrl";
import resvg from "@resvg/resvg-wasm/index_bg.wasm";
import { ConsoleLogger } from "../ports/logger";
import type { Container } from "./types";

/** The bindings, `[vars]` and secrets of the Worker. */
export type ServerEnv = Readonly<{
  DB: D1Database;
  IMAGES: R2Bucket;
  MAP: R2Bucket;
  /** The static files, with the fonts of the preview images. */
  ASSETS: Fetcher;
  GUEST_LIMITER: RateLimit;
  INTAKE_LIMITER: RateLimit;
  LOGIN_LIMITER: RateLimit;
  LOGIN_EMAIL_LIMITER: RateLimit;
  REPORT_LIMITER: RateLimit;
  APP_URL: string;
  /** "cloudflare", or "sample" to keep the mails on a local machine. */
  MAILER: string;
  /** For "cloudflare": the binding, and the address the mails come from. */
  EMAIL?: SendEmail;
  MAIL_FROM?: string;
  /**
   * "instagram", "none" to ask no service, or "sample" for made-up accounts on
   * a local machine.
   */
  LINK_PROFILE_SOURCE: string;
  /** Secrets, for "instagram". */
  INSTAGRAM_USER_ID?: string;
  INSTAGRAM_ACCESS_TOKEN?: string;
  /**
   * "instagram", "none" to let no owner in, or "sample" for a made-up page to
   * sign in on, on a local machine.
   */
  OWNER_IDENTITY_PROVIDER: string;
  /** Secrets, for "instagram": the app of Meta. */
  META_APP_ID?: string;
  META_APP_SECRET?: string;
  META_LOGIN_CONFIG_ID?: string;
}>;

/** Where `apps/web/vite/previewFonts.ts` puts them. */
const PREVIEW_FONTS_PATH = "/preview-fonts/";

const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

/** Throws for a setting that would only pretend to work once deployed. */
function assertLocal(env: ServerEnv, setting: string): void {
  if (!LOCAL_HOSTS.includes(new URL(env.APP_URL).hostname)) {
    throw new Error(`${setting} "sample" is only for local use`);
  }
}

// The container is made for each request, and the mails have to outlive it.
let sampleMailbox: SampleMailbox | null = null;

function mailOf(env: ServerEnv): Pick<Container, "mailer" | "mailbox"> {
  const { siteName } = content;
  switch (env.MAILER) {
    case "sample":
      assertLocal(env, "MAILER");
      sampleMailbox ??= createSampleMailbox(siteName);
      return { mailer: sampleMailbox.mailer, mailbox: sampleMailbox };
    case "cloudflare":
      if (!env.EMAIL || !env.MAIL_FROM) {
        throw new Error("EMAIL or MAIL_FROM is not set");
      }
      return {
        mailer: createCloudflareMailer(
          env.EMAIL,
          { from: env.MAIL_FROM, siteName },
          ConsoleLogger,
        ),
        mailbox: null,
      };
    default:
      throw new Error('MAILER is not "cloudflare" or "sample"');
  }
}

function linkProfileSourceOf(env: ServerEnv): LinkProfileSource {
  const { INSTAGRAM_USER_ID, INSTAGRAM_ACCESS_TOKEN } = env;
  switch (env.LINK_PROFILE_SOURCE) {
    case "sample":
      assertLocal(env, "LINK_PROFILE_SOURCE");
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
    case "none":
      return NoLinkProfileSource;
    default:
      throw new Error(
        'LINK_PROFILE_SOURCE is not "instagram", "none" or "sample"',
      );
  }
}

/** The page that stands in for Instagram's, on a local machine. */
const SAMPLE_SIGN_IN_PATH = "/dev/instagram";

// Outlives the container of a request, as the mails do.
let sampleOwnerIdentities: SampleOwnerIdentities | null = null;

function ownerSignInOf(
  env: ServerEnv,
): Pick<Container, "ownerIdentities" | "sampleSignIn"> {
  const callbackUrl = ownerCallbackUrlOf(env.APP_URL);
  const { META_APP_ID, META_APP_SECRET, META_LOGIN_CONFIG_ID } = env;
  switch (env.OWNER_IDENTITY_PROVIDER) {
    case "sample":
      assertLocal(env, "OWNER_IDENTITY_PROVIDER");
      sampleOwnerIdentities ??= createSampleOwnerIdentities(
        {
          signInUrl: new URL(SAMPLE_SIGN_IN_PATH, env.APP_URL).href,
          callbackUrl,
        },
        SystemClock,
      );
      return {
        ownerIdentities: sampleOwnerIdentities.provider,
        sampleSignIn: sampleOwnerIdentities,
      };
    case "instagram":
      if (!META_APP_ID || !META_APP_SECRET || !META_LOGIN_CONFIG_ID) {
        throw new Error(
          "META_APP_ID, META_APP_SECRET and META_LOGIN_CONFIG_ID are not set",
        );
      }
      return {
        ownerIdentities: createInstagramOwnerIdentityProvider(
          {
            appId: META_APP_ID,
            appSecret: META_APP_SECRET,
            configId: META_LOGIN_CONFIG_ID,
            redirectUri: callbackUrl,
          },
          ConsoleLogger,
        ),
        sampleSignIn: null,
      };
    case "none":
      return {
        ownerIdentities: createNoOwnerIdentityProvider(callbackUrl),
        sampleSignIn: null,
      };
    default:
      throw new Error(
        'OWNER_IDENTITY_PROVIDER is not "instagram", "none" or "sample"',
      );
  }
}

export function createContainer(env: ServerEnv): Container {
  const mapArchive = createR2MapArchive(env.MAP);
  return {
    config: { ...content, appUrl: env.APP_URL },
    clock: SystemClock,
    idGenerator: UuidV7Generator,
    tokenGenerator: RandomTokenGenerator,
    logger: ConsoleLogger,
    guestLimiter: createRateLimiter(env.GUEST_LIMITER),
    intakeLimiter: createRateLimiter(env.INTAKE_LIMITER),
    loginLimiter: createRateLimiter(env.LOGIN_LIMITER),
    loginEmailLimiter: createRateLimiter(env.LOGIN_EMAIL_LIMITER),
    reportLimiter: createRateLimiter(env.REPORT_LIMITER),
    ...mailOf(env),
    ...ownerSignInOf(env),
    images: createR2ImageStorage(env.IMAGES, ConsoleLogger),
    profiles: linkProfileSourceOf(env),
    places: createD1PlaceDirectory(env.DB, ConsoleLogger),
    mapArchive,
    previewRenderer: createPreviewRenderer(
      mapArchive,
      createAssetReader(env.ASSETS, new URL(PREVIEW_FONTS_PATH, env.APP_URL)),
      { resvg, webpDecoder },
    ),
    repositories: createD1Repositories(env.DB),
    unitsOfWork: createD1UnitsOfWork(env.DB),
  };
}
