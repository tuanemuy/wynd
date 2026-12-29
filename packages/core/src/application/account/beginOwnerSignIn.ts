import type { OwnerProvider } from "@repo/core/domain/shared/actor";
import type { ServiceArgs } from "../types";

/**
 * Starts the sign-in of a store owner. The device keeps `state`, to tell its
 * own sign-in from one that someone else started.
 */
export function beginOwnerSignIn({
  container: { ownerIdentities, tokenGenerator },
  input: { provider },
}: ServiceArgs<{ provider: OwnerProvider }>): Readonly<{
  url: string;
  state: string;
}> {
  const { token: state } = tokenGenerator.generate();
  return { url: ownerIdentities.authorizationUrl(provider, state), state };
}
