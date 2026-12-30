import type { Logger } from "@repo/core/application/ports/logger";
import type {
  ExchangeError,
  OwnerIdentityProvider,
} from "@repo/core/domain/account/ports/ownerIdentityProvider";
import { err, ok } from "@repo/core/lib/result";
import { z } from "zod";
import { askGraph, GRAPH_API, type GraphAnswer } from "./graphApi";

const DIALOG = "https://www.facebook.com/dialog/oauth";
/** What the Graph API answers for a code that is used, expired or not its own. */
const INVALID_CODE = { type: "OAuthException", code: 100 };

export type UnifiedLoginApp = Readonly<{
  appId: string;
  appSecret: string;
  /** Of the Facebook Login for Business configuration. */
  configId: string;
  /** Exactly as it is registered with the app. */
  redirectUri: string;
}>;

const tokenSchema = z.object({ access_token: z.string().min(1) });
const accountsSchema = z.object({
  data: z.array(
    z.object({
      id: z.string().min(1),
      username: z.string().regex(/^[\w.]+$/),
    }),
  ),
});

/**
 * Signs in with the Instagram API with Unified Login. It connects professional
 * accounts only, so an account it returns is one.
 */
export function createInstagramOwnerIdentityProvider(
  { appId, appSecret, configId, redirectUri }: UnifiedLoginApp,
  logger: Logger,
  baseUrl: string = GRAPH_API,
): OwnerIdentityProvider {
  const refuse = (
    kind: ExchangeError["kind"],
    reason: Readonly<Record<string, unknown>>,
  ) => {
    logger.warn("An owner could not sign in with Instagram", {
      kind,
      ...reason,
    });
    return err({ kind });
  };

  const unavailable = (
    answer: Exclude<GraphAnswer<never>, { kind: "found" }>,
  ) => {
    if (answer.kind === "none") {
      return refuse("ProviderUnavailable", answer.reason);
    }
    const { status, code, subcode } = answer;
    return refuse("ProviderUnavailable", { status, code, subcode });
  };

  return {
    authorizationUrl: (_, state) => {
      const url = new URL(DIALOG);
      url.searchParams.set("client_id", appId);
      url.searchParams.set("config_id", configId);
      url.searchParams.set("redirect_uri", redirectUri);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("state", state);
      return url.href;
    },

    exchange: async (provider, callback) => {
      // No documented error means that the account is not a professional one.
      if (callback.kind === "error") return err({ kind: "SignInDenied" });

      const tokenUrl = new URL(`${baseUrl}/oauth/access_token`);
      tokenUrl.searchParams.set("client_id", appId);
      tokenUrl.searchParams.set("client_secret", appSecret);
      tokenUrl.searchParams.set("redirect_uri", redirectUri);
      tokenUrl.searchParams.set("code", callback.code);
      const token = await askGraph(tokenUrl, tokenSchema);
      if (token.kind !== "found") {
        return token.kind === "failed" &&
          token.type === INVALID_CODE.type &&
          token.code === INVALID_CODE.code
          ? refuse("SignInDenied", { subcode: token.subcode })
          : unavailable(token);
      }

      const accountsUrl = new URL(`${baseUrl}/me/assigned_instagram_accounts`);
      accountsUrl.searchParams.set("fields", "id,username");
      accountsUrl.searchParams.set("access_token", token.value.access_token);
      const accounts = await askGraph(accountsUrl, accountsSchema);
      if (accounts.kind !== "found") return unavailable(accounts);

      const [account, ...others] = accounts.value.data;
      if (!account) return refuse("NotProfessional", { accounts: 0 });
      // Which of them is the store's is for the owner to say, on the dialog.
      if (others.length > 0) {
        return refuse("SignInDenied", { accounts: others.length + 1 });
      }
      return ok({
        identity: { provider, accountId: account.id },
        handle: account.username.toLowerCase(),
        professional: true,
      });
    },
  };
}
