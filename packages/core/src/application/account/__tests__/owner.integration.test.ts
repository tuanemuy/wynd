import { env } from "cloudflare:test";
import { tokenHash } from "@repo/core/adapters/d1/__tests__/fixtures";
import type {
  OwnerIdentityProvider,
  OwnerSignInCallback,
} from "@repo/core/domain/account/ports/ownerIdentityProvider";
import type { OwnerSignInResult } from "@repo/core/domain/account/valueObject";
import { err, ok } from "@repo/core/lib/result";
import { describe, expect, it, vi } from "vitest";
import { container as real } from "../../__tests__/container";
import type { Container } from "../../di/types";
import { beginOwnerSignIn } from "../beginOwnerSignIn";
import { resolveOwner } from "../resolveOwner";
import { resolveViewer } from "../resolveViewer";
import { signInOwner } from "../signInOwner";
import { startGuest } from "../startGuest";

const C1: OwnerSignInCallback = { kind: "code", code: "c1" };
const IDENTITY = {
  provider: "instagram",
  accountId: "17841400000000001",
} as const;
const TSUKI: OwnerSignInResult = {
  identity: IDENTITY,
  handle: "kissa_tsuki",
  professional: true,
};
const OWNER = { identity: IDENTITY, handle: "kissa_tsuki" };

type Exchange = OwnerIdentityProvider["exchange"];

const at = (time: string): Container => ({
  ...real,
  clock: { now: () => new Date(`2026-12-05T${time}:00Z`) },
});
const exchanging = (
  answer: Awaited<ReturnType<Exchange>>,
): Readonly<{ container: Container; exchange: ReturnType<typeof vi.fn> }> => {
  const exchange = vi.fn<Exchange>(async () => answer);
  return {
    container: {
      ...at("10:00"),
      ownerIdentities: { ...real.ownerIdentities, exchange },
    },
    exchange,
  };
};
const signIn = (
  container: Container,
  callback: OwnerSignInCallback = C1,
  state = "st1",
  expectedState: string | null = "st1",
) =>
  signInOwner({
    container,
    input: { provider: "instagram", callback, state, expectedState },
  });
const signedIn = async () => {
  const result = await signIn(exchanging(ok(TSUKI)).container);
  if (result.kind !== "SignedIn") throw new Error(result.kind);
  return result;
};
const resolve = (token: string | null, container: Container = real) =>
  resolveOwner({ container, input: { token } });
const sessionCount = () =>
  env.DB.prepare("SELECT count(*) AS n FROM owner_sessions").first("n");

describe("beginOwnerSignIn", () => {
  it("TC-account-beginOwnerSignIn-01 sends the owner to the service with a state", async () => {
    const tokenGenerator = {
      ...real.tokenGenerator,
      generate: () => ({ token: "s", hash: tokenHash("h") }),
    };
    expect(
      beginOwnerSignIn({
        container: { ...real, tokenGenerator },
        input: { provider: "instagram" },
      }),
    ).toEqual({
      state: "s",
      url: real.ownerIdentities.authorizationUrl("instagram", "s"),
    });
    expect(await sessionCount()).toBe(0);
  });
});

describe("signInOwner", () => {
  it("TC-account-signInOwner-01 starts a session of 12 hours", async () => {
    const { container, exchange } = exchanging(ok(TSUKI));
    const result = await signIn(container);
    expect(result).toEqual({
      kind: "SignedIn",
      token: expect.any(String),
      owner: OWNER,
    });
    if (result.kind !== "SignedIn") return;
    expect(exchange).toHaveBeenCalledExactlyOnceWith("instagram", C1);
    const hash = real.tokenGenerator.hash(result.token);
    expect(await real.repositories.ownerSessions.find(hash)).toEqual({
      tokenHash: hash,
      owner: OWNER,
      createdAt: new Date("2026-12-05T10:00:00Z"),
      expiresAt: new Date("2026-12-05T22:00:00Z"),
    });
    expect(await resolve(result.token, at("10:00"))).toEqual(OWNER);
  });

  const expectRefused = async (
    callback: OwnerSignInCallback,
    answer: Awaited<ReturnType<Exchange>>,
    kind: string,
  ) => {
    const { container, exchange } = exchanging(answer);
    expect(await signIn(container, callback)).toEqual({ kind });
    expect(exchange).toHaveBeenCalledExactlyOnceWith("instagram", callback);
    expect(await sessionCount()).toBe(0);
  };

  it("TC-account-signInOwner-02 lets no personal account in", async () => {
    const personal = { ...TSUKI, professional: false };
    await expectRefused(C1, ok(personal), "NotEligible");
  });

  it("TC-account-signInOwner-03 tells that the owner stopped", async () => {
    const callback = { kind: "error", error: "access_denied" } as const;
    const answer = err({ kind: "SignInDenied" } as const);
    await expectRefused(callback, answer, "SignInDenied");
  });

  it("TC-account-signInOwner-04 tells that the service is out of reach", async () => {
    const answer = err({ kind: "ProviderUnavailable" } as const);
    await expectRefused(C1, answer, "ProviderUnavailable");
  });

  it("TC-account-signInOwner-09 tells that the service refused the account", async () => {
    const callback = { kind: "error", error: "not_professional" } as const;
    const answer = err({ kind: "NotProfessional" } as const);
    await expectRefused(callback, answer, "NotEligible");
  });

  it("TC-account-signInOwner-06 ignores a sign-in that the device did not start", async () => {
    for (const expected of ["st1", null]) {
      const { container, exchange } = exchanging(ok(TSUKI));
      expect(await signIn(container, C1, "st-other", expected)).toEqual({
        kind: "SignInDenied",
      });
      expect(exchange).not.toHaveBeenCalled();
    }
    expect(await sessionCount()).toBe(0);
  });
});

describe("resolveOwner", () => {
  it("TC-account-resolveOwner-01 finds nobody without a token", async () => {
    expect(await resolve(null)).toBeNull();
  });

  it("TC-account-resolveOwner-02 finds the owner who signed in", async () => {
    const { token, owner } = await signedIn();
    expect(await resolve(token, at("12:00"))).toEqual(owner);
    expect(await resolve(token, at("21:59"))).toEqual(owner);
  });

  it("TC-account-resolveOwner-03 forgets the owner after 12 hours", async () => {
    const { token } = await signedIn();
    expect(await resolve(token, at("22:30"))).toBeNull();
    expect(await resolve(token, at("22:00"))).toBeNull();
  });

  it("TC-account-resolveOwner-04 takes no token of a user", async () => {
    const started = await startGuest({ container: real });
    if (started.kind !== "Started") throw new Error(started.kind);
    expect(await resolve(started.token)).toBeNull();
  });
});

it("TC-account-resolveViewer-06 takes the token of an owner for a visitor", async () => {
  const { token } = await signedIn();
  expect(
    await resolveViewer({ container: at("12:00"), input: { token } }),
  ).toEqual({ kind: "visitor" });
});
