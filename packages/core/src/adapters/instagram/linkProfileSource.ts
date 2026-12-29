import type { Logger } from "@repo/core/application/ports/logger";
import type {
  LinkProfile,
  LinkProfileSource,
} from "@repo/core/domain/store/ports/linkProfileSource";
import { err, ok } from "@repo/core/lib/result";
import { z } from "zod";
import { askGraph, GRAPH_API } from "./graphApi";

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

      const answer = await askGraph(url, foundSchema);
      switch (answer.kind) {
        case "found": {
          const { name, biography, profile_picture_url } =
            answer.value.business_discovery;
          return ok({
            displayName: name || null,
            bio: biography || null,
            iconUrl: profile_picture_url || null,
            professional: true,
          });
        }
        case "failed": {
          const { status, code, subcode } = answer;
          return code === UNKNOWN_ACCOUNT.code &&
            subcode === UNKNOWN_ACCOUNT.subcode
            ? ok(NOT_PROFESSIONAL)
            : unavailable({ status, code, subcode });
        }
        case "none":
          return unavailable(answer.reason);
      }
    },
  };
}
