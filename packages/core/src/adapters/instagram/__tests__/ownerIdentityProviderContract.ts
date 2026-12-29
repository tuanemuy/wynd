import type { OwnerIdentityProvider } from "@repo/core/domain/account/ports/ownerIdentityProvider";
import { describe, expect, it } from "vitest";

export type SignedInAccount = Readonly<{
  accountId: string;
  username: string;
  kind: "business" | "creator" | "personal";
}>;

export type Service = Readonly<{
  provider: OwnerIdentityProvider;
  /** The code of an account that signed in and allowed the connection. */
  allow(account: SignedInAccount): string;
  expired(account: SignedInAccount): string;
  /** A code that was issued to another app. */
  ofAnotherApp(account: SignedInAccount): string;
  /** The `error` it comes back with when the owner stops. */
  canceled: string;
  /** The one for a personal account, where the service has one. */
  refused: string;
}>;

type Setup = Readonly<{
  reachable(): Promise<Service>;
  unreachable(): Promise<Pick<Service, "provider" | "allow">>;
}>;

const CAFE: SignedInAccount = {
  accountId: "17841400000000001",
  username: "Cafe_Wynd",
  kind: "business",
};
const code = (value: string) => ({ kind: "code", code: value }) as const;
const failure = (kind: string) => ({ ok: false, error: { kind } });
const signedIn = (handle: string, professional = true) => ({
  ok: true,
  value: {
    identity: { provider: "instagram", accountId: CAFE.accountId },
    handle,
    professional,
  },
});

/** Every adapter of `OwnerIdentityProvider` keeps this, and so do its fakes. */
export function describeOwnerIdentityProvider(name: string, setup: Setup) {
  describe(`OwnerIdentityProvider: ${name}`, () => {
    it("TC-ports-ownerIdentityProvider-01 carries the state", async () => {
      const { provider } = await setup.reachable();
      const url = provider.authorizationUrl("instagram", "s-123");
      expect(URL.canParse(url)).toBe(true);
      expect(url).toContain("s-123");
    });

    it("TC-ports-ownerIdentityProvider-02 signs a business account in", async () => {
      const { provider, allow } = await setup.reachable();
      expect(await provider.exchange("instagram", code(allow(CAFE)))).toEqual(
        signedIn("cafe_wynd"),
      );
    });

    it("TC-ports-ownerIdentityProvider-03 signs a creator account in", async () => {
      const { provider, allow } = await setup.reachable();
      const creator = { ...CAFE, kind: "creator" } as const;
      expect(
        await provider.exchange("instagram", code(allow(creator))),
      ).toEqual(signedIn("cafe_wynd"));
    });

    it("TC-ports-ownerIdentityProvider-05 knows an account by its id", async () => {
      const { provider, allow } = await setup.reachable();
      const c1 = allow(CAFE);
      const c2 = allow({ ...CAFE, username: "cafe_wynd_tokyo" });
      expect(await provider.exchange("instagram", code(c1))).toEqual(
        signedIn("cafe_wynd"),
      );
      expect(await provider.exchange("instagram", code(c2))).toEqual(
        signedIn("cafe_wynd_tokyo"),
      );
    });

    it("TC-ports-ownerIdentityProvider-06 denies a code that was never issued", async () => {
      const { provider } = await setup.reachable();
      expect(
        await provider.exchange("instagram", code("invalid-code")),
      ).toEqual(failure("SignInDenied"));
    });

    it("TC-ports-ownerIdentityProvider-07 is unavailable when it cannot be reached", async () => {
      const { provider, allow } = await setup.unreachable();
      expect(await provider.exchange("instagram", code(allow(CAFE)))).toEqual(
        failure("ProviderUnavailable"),
      );
    });

    it("TC-ports-ownerIdentityProvider-08 takes a code once", async () => {
      const { provider, allow } = await setup.reachable();
      const c1 = code(allow(CAFE));
      expect(await provider.exchange("instagram", c1)).toMatchObject({
        ok: true,
      });
      expect(await provider.exchange("instagram", c1)).toEqual(
        failure("SignInDenied"),
      );
    });

    it("TC-ports-ownerIdentityProvider-09 denies an expired code", async () => {
      const { provider, expired } = await setup.reachable();
      expect(await provider.exchange("instagram", code(expired(CAFE)))).toEqual(
        failure("SignInDenied"),
      );
    });

    it("TC-ports-ownerIdentityProvider-10 denies a code of another app", async () => {
      const { provider, ofAnotherApp } = await setup.reachable();
      expect(
        await provider.exchange("instagram", code(ofAnotherApp(CAFE))),
      ).toEqual(failure("SignInDenied"));
    });

    it("TC-ports-ownerIdentityProvider-12 is denied when the owner stops", async () => {
      const { provider, canceled } = await setup.reachable();
      expect(
        await provider.exchange("instagram", {
          kind: "error",
          error: canceled,
        }),
      ).toEqual(failure("SignInDenied"));
    });
  });
}

/**
 * What a service that lets a personal account try keeps as well. Unified Login
 * connects none, and documents no error for one.
 */
export function describePersonalAccounts(
  name: string,
  setup: Pick<Setup, "reachable">,
) {
  describe(`OwnerIdentityProvider: a personal account of ${name}`, () => {
    it("TC-ports-ownerIdentityProvider-04 tells a personal account", async () => {
      const { provider, allow } = await setup.reachable();
      const personal = { ...CAFE, kind: "personal" } as const;
      expect(
        await provider.exchange("instagram", code(allow(personal))),
      ).toEqual(signedIn("cafe_wynd", false));
    });

    it("TC-ports-ownerIdentityProvider-11 tells that a personal account was refused", async () => {
      const { provider, refused } = await setup.reachable();
      expect(
        await provider.exchange("instagram", { kind: "error", error: refused }),
      ).toEqual(failure("NotProfessional"));
    });
  });
}
