import type {
  LinkProfile,
  LinkProfileSource,
} from "@repo/core/domain/store/ports/linkProfileSource";
import { err, ok } from "@repo/core/lib/result";

/** Professional accounts by their handle, or what the service is like. */
export type SampleAccounts =
  | Readonly<Record<string, Omit<LinkProfile, "professional">>>
  | "unavailable";

/** Made-up accounts to work on the app without credentials. */
const SAMPLE_ACCOUNTS: SampleAccounts = {
  "wynd.sample.coffee": {
    displayName: "珈琲 みちくさ",
    bio: "路地裏の小さな珈琲店です。",
    iconUrl: null,
  },
  "wynd.sample.books": {
    displayName: "ひぐらし書房",
    bio: "古本と小さな展示。",
    iconUrl: null,
  },
};

/** Stands in for Instagram where the app runs locally, and in tests. */
export function createSampleLinkProfileSource(
  accounts: SampleAccounts = SAMPLE_ACCOUNTS,
): LinkProfileSource {
  return {
    fetch: async (link) => {
      if (link.kind !== "instagram") return ok(null);
      if (accounts === "unavailable") return err({ kind: "SourceUnavailable" });
      const account = Object.hasOwn(accounts, link.handle)
        ? accounts[link.handle]
        : undefined;
      return ok(
        account
          ? { ...account, professional: true }
          : {
              displayName: null,
              bio: null,
              iconUrl: null,
              professional: false,
            },
      );
    },
  };
}
