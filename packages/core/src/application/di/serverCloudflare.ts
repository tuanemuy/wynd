/// <reference path="./wasm.d.ts" />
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
import { assertServerEnv, type ServerEnv } from "./serverEnv";
import type { Container } from "./types";

/** Where `apps/web/vite/previewFonts.ts` puts them. */
const PREVIEW_FONTS_PATH = "/preview-fonts/";

/** `assertServerEnv` has checked that it is there. */
function given<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("A setting was not checked");
  return value;
}

// The container is made for each request, and the mails have to outlive it.
let sampleMailbox: SampleMailbox | null = null;

function mailOf(env: ServerEnv): Pick<Container, "mailer" | "mailbox"> {
  const { siteName } = content;
  if (env.MAILER === "sample") {
    sampleMailbox ??= createSampleMailbox(siteName);
    return { mailer: sampleMailbox.mailer, mailbox: sampleMailbox };
  }
  return {
    mailer: createCloudflareMailer(
      given(env.EMAIL),
      { from: given(env.MAIL_FROM), siteName },
      ConsoleLogger,
    ),
    mailbox: null,
  };
}

function linkProfileSourceOf(env: ServerEnv): LinkProfileSource {
  switch (env.LINK_PROFILE_SOURCE) {
    case "sample":
      return createSampleLinkProfileSource();
    case "instagram":
      return createInstagramLinkProfileSource(
        {
          userId: given(env.INSTAGRAM_USER_ID),
          accessToken: given(env.INSTAGRAM_ACCESS_TOKEN),
        },
        ConsoleLogger,
      );
    default:
      return NoLinkProfileSource;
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
  switch (env.OWNER_IDENTITY_PROVIDER) {
    case "sample":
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
      return {
        ownerIdentities: createInstagramOwnerIdentityProvider(
          {
            appId: given(env.META_APP_ID),
            appSecret: given(env.META_APP_SECRET),
            configId: given(env.META_LOGIN_CONFIG_ID),
            redirectUri: callbackUrl,
          },
          ConsoleLogger,
        ),
        sampleSignIn: null,
      };
    default:
      return {
        ownerIdentities: createNoOwnerIdentityProvider(callbackUrl),
        sampleSignIn: null,
      };
  }
}

/** Throws when the settings are not complete. */
export function createContainer(env: ServerEnv): Container {
  assertServerEnv(env);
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
