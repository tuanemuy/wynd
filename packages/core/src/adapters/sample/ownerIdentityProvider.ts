import type {
  SampleAccount,
  SampleSignIn,
} from "@repo/core/application/ports/sampleSignIn";
import type { OwnerIdentityProvider } from "@repo/core/domain/account/ports/ownerIdentityProvider";
import type { Clock } from "@repo/core/domain/shared/ports/clock";
import { err, ok } from "@repo/core/lib/result";

/** Imitates the page that asks an owner, and the service behind it. */
export type SampleOwnerIdentities = SampleSignIn &
  Readonly<{ provider: OwnerIdentityProvider }>;

const CODE_MINUTES = 10;
const REFUSED_PERSONAL = "not_professional";

/** Without an account, the service is out of reach. */
type Issued = Readonly<{ account: SampleAccount | null; expiresAt: number }>;

/** Stands in for Instagram where the app runs locally, and in tests. */
export function createSampleOwnerIdentities(
  {
    signInUrl,
    callbackUrl,
  }: Readonly<{ signInUrl: string; callbackUrl: string }>,
  clock: Clock,
): SampleOwnerIdentities {
  const issued = new Map<string, Issued>();

  const codeFor = (account: SampleAccount | null) => {
    const now = clock.now().getTime();
    for (const [code, { expiresAt }] of issued) {
      if (expiresAt <= now) issued.delete(code);
    }
    const code = crypto.randomUUID();
    issued.set(code, { account, expiresAt: now + CODE_MINUTES * 60_000 });
    return code;
  };

  return {
    provider: {
      authorizationUrl: (_, state) => {
        const url = new URL(signInUrl);
        url.searchParams.set("state", state);
        return url.href;
      },
      exchange: async (provider, callback) => {
        if (callback.kind === "error") {
          return err({
            kind:
              callback.error === REFUSED_PERSONAL
                ? "NotProfessional"
                : "SignInDenied",
          });
        }
        const found = issued.get(callback.code);
        issued.delete(callback.code);
        if (!found || found.expiresAt <= clock.now().getTime()) {
          return err({ kind: "SignInDenied" });
        }
        if (!found.account) return err({ kind: "ProviderUnavailable" });
        const { accountId, handle, professional } = found.account;
        return ok({
          identity: { provider, accountId },
          handle: handle.toLowerCase(),
          professional,
        });
      },
    },

    answer: (state, answer) => {
      const url = new URL(callbackUrl);
      switch (answer.kind) {
        case "allow":
          url.searchParams.set("code", codeFor(answer.account));
          break;
        case "outage":
          url.searchParams.set("code", codeFor(null));
          break;
        case "cancel":
          url.searchParams.set("error", "access_denied");
          break;
        case "refusePersonal":
          url.searchParams.set("error", REFUSED_PERSONAL);
          break;
      }
      url.searchParams.set("state", state);
      return url.href;
    },
  };
}
