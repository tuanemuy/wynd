import {
  type NotEligible,
  OwnerSession,
} from "@repo/core/domain/account/entity";
import type {
  OwnerSignInCallback,
  ProviderUnavailable,
  SignInDenied,
} from "@repo/core/domain/account/ports/ownerIdentityProvider";
import type { OwnerActor, OwnerProvider } from "@repo/core/domain/shared/actor";
import type { ServiceArgs } from "../types";

export type SignInOwnerResult =
  /** The device keeps `token`. It can't be read again. */
  | Readonly<{ kind: "SignedIn"; token: string; owner: OwnerActor }>
  | NotEligible
  | SignInDenied
  | ProviderUnavailable;

/** Signs a store owner in when the social service sends them back. */
export async function signInOwner({
  container: { ownerIdentities, repositories, tokenGenerator, clock },
  input: { provider, callback, state, expectedState },
}: ServiceArgs<{
  provider: OwnerProvider;
  callback: OwnerSignInCallback;
  /** What came back in the URL. */
  state: string;
  /** What the device kept of `beginOwnerSignIn`. */
  expectedState: string | null;
}>): Promise<SignInOwnerResult> {
  if (state !== expectedState) return { kind: "SignInDenied" };
  const result = await ownerIdentities.exchange(provider, callback);
  if (!result.ok) {
    return result.error.kind === "NotProfessional"
      ? { kind: "NotEligible" }
      : result.error;
  }
  const { token, hash } = tokenGenerator.generate();
  const session = OwnerSession.issue(hash, result.value, clock.now());
  if (!session.ok) return session.error;
  await repositories.ownerSessions.insert(session.value);
  return { kind: "SignedIn", token, owner: session.value.owner };
}
