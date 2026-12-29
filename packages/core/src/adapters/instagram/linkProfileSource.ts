import type { Logger } from "@repo/core/application/ports/logger";
import type {
  LinkProfile,
  LinkProfileSource,
} from "@repo/core/domain/store/ports/linkProfileSource";
import { err, ok } from "@repo/core/lib/result";
import { z } from "zod";

const GRAPH_API = "https://graph.facebook.com/v27.0";
const TIMEOUT_MS = 10_000;
/**
 * What the Graph API answers for a username that is not that of a professional
 * account. Its reference does not list these numbers.
 */
const UNKNOWN_ACCOUNT = { code: 110, subcode: 2207013 };

export type InstagramCredentials = Readonly<{
  /** The id of our own professional account, which asks about the others. */
  userId: string;
  accessToken: string;
}>;

const foundSchema = z.object({
  business_discovery: z.object({
    name: z.string().nullish(),
    biography: z.string().nullish(),
    profile_picture_url: z.string().nullish(),
  }),
});
const failedSchema = z.object({
  error: z.object({
    code: z.number(),
    error_subcode: z.number().optional(),
  }),
});

const NOT_PROFESSIONAL: LinkProfile = {
  displayName: null,
  bio: null,
  iconUrl: null,
  professional: false,
};

/** Asks the Business Discovery of the Instagram API with Facebook Login. */
export function createInstagramLinkProfileSource(
  { userId, accessToken }: InstagramCredentials,
  logger: Logger,
  baseUrl: string = GRAPH_API,
): LinkProfileSource {
  // The URL holds the token, so neither it nor an error that may name it is
  // ever logged.
  const unavailable = (reason: Readonly<Record<string, unknown>>) => {
    logger.warn("Instagram did not answer about an account", reason);
    return err({ kind: "SourceUnavailable" } as const);
  };

  return {
    fetch: async (link) => {
      if (link.kind !== "instagram") return ok(null);
      const url = new URL(`${baseUrl}/${encodeURIComponent(userId)}`);
      url.searchParams.set(
        "fields",
        `business_discovery.username(${link.handle}){name,biography,profile_picture_url}`,
      );
      url.searchParams.set("access_token", accessToken);

      let status: number;
      let answer: unknown;
      try {
        const response = await fetch(url, {
          redirect: "error",
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        status = response.status;
        answer = await response.json();
      } catch (error) {
        const name = error instanceof Error ? error.name : "unknown";
        return unavailable({ reason: name });
      }

      const found = foundSchema.safeParse(answer);
      if (found.success) {
        const { name, biography, profile_picture_url } =
          found.data.business_discovery;
        return ok({
          displayName: name || null,
          bio: biography || null,
          iconUrl: profile_picture_url || null,
          professional: true,
        });
      }
      const failed = failedSchema.safeParse(answer);
      if (!failed.success) return unavailable({ status });
      const { code, error_subcode } = failed.data.error;
      return code === UNKNOWN_ACCOUNT.code &&
        error_subcode === UNKNOWN_ACCOUNT.subcode
        ? ok(NOT_PROFESSIONAL)
        : unavailable({ status, code, subcode: error_subcode });
    },
  };
}
