import type { OwnerProvider } from "@repo/core/domain/shared/actor";
import type { Result } from "@repo/core/lib/result";
import type { OwnerSignInResult } from "../valueObject";

/** What the social service sent back with the owner. */
export type OwnerSignInCallback =
  | Readonly<{ kind: "code"; code: string }>
  | Readonly<{ kind: "error"; error: string }>;

/** The service refused the account for not being a professional one. */
export type NotProfessional = Readonly<{ kind: "NotProfessional" }>;
/** The owner stopped or did not allow it, or the code cannot be used. */
export type SignInDenied = Readonly<{ kind: "SignInDenied" }>;
export type ProviderUnavailable = Readonly<{ kind: "ProviderUnavailable" }>;

export type ExchangeError =
  | NotProfessional
  | SignInDenied
  | ProviderUnavailable;

/** The sign-in of a store owner with an account of a social service. */
export interface OwnerIdentityProvider {
  /** The page to sign in on. It sends the owner back with the `state`. */
  authorizationUrl(provider: OwnerProvider, state: string): string;
  exchange(
    provider: OwnerProvider,
    callback: OwnerSignInCallback,
  ): Promise<Result<OwnerSignInResult, ExchangeError>>;
}
