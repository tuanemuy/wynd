import type { OwnerIdentityProvider } from "@repo/core/domain/account/ports/ownerIdentityProvider";
import { err } from "@repo/core/lib/result";

/**
 * Asks no service, for a deployment without an app of Meta. Owners come right
 * back and see what they see when Instagram can't be reached.
 */
export const createNoOwnerIdentityProvider = (
  callbackUrl: string,
): OwnerIdentityProvider => ({
  authorizationUrl: (_, state) => {
    const url = new URL(callbackUrl);
    url.searchParams.set("error", "unavailable");
    url.searchParams.set("state", state);
    return url.href;
  },
  exchange: async () => err({ kind: "ProviderUnavailable" }),
});
