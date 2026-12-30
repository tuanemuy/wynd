import type { OwnerIdentity } from "@repo/core/domain/shared/actor";
import { err, ok, type Result } from "@repo/core/lib/result";

declare const accountBrand: unique symbol;

export type Email = string & { readonly [accountBrand]: "Email" };
export type InvalidEmail = Readonly<{ kind: "InvalidEmail" }>;

const EMAIL_MAX_LENGTH = 254;
const EMAIL = /^[^@]+@[^@\s.]+(\.[^@\s.]+)+$/;

export const Email = {
  parse: (raw: string): Result<Email, InvalidEmail> => {
    const value = raw.trim().toLowerCase();
    return value.length <= EMAIL_MAX_LENGTH && EMAIL.test(value)
      ? ok(value as Email)
      : err({ kind: "InvalidEmail" });
  },
};

/** Made by `TokenGenerator` only. The token itself is never stored. */
export type TokenHash = string & { readonly [accountBrand]: "TokenHash" };

/** The account of a social service that someone signed in with. */
export type OwnerSignInResult = Readonly<{
  identity: OwnerIdentity;
  /** Lowercase. */
  handle: string;
  /** Whether it is a business or a creator account. */
  professional: boolean;
}>;
