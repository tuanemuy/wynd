import { env } from "cloudflare:test";
import {
  email,
  member,
  repositories,
  unwrapVoid,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { createContainer } from "@repo/core/application/di/serverCloudflare";
import type { ServerEnv } from "@repo/core/application/di/serverEnv";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  allowsIntake,
  allowsLoginMail,
  currentViewer,
  renewUserCookie,
  signIn,
  signOut,
  withNewUser,
  withUser,
} from "../viewer";

const { cookies, address, setCookie } = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  address: { value: "" },
  setCookie: vi.fn(),
}));
vi.mock("@tanstack/react-start/server", () => ({
  getCookie: (name: string) => cookies.get(name),
  setCookie: (name: string, value: string, options: object) => {
    cookies.set(name, value);
    setCookie(name, value, options);
  },
  getRequestHeader: () => address.value,
}));

const container = createContainer(env as unknown as ServerEnv);
const NAME = "__Host-wynd-user";
let device = 0;

beforeEach(() => {
  cookies.clear();
  setCookie.mockClear();
  address.value = `198.51.100.${++device}`;
});

describe("withNewUser", () => {
  it("starts one guest, whom the device keeps", async () => {
    const first = await withNewUser(container, async (userId) => userId);
    expect(await withNewUser(container, async (userId) => userId)).toBe(first);
    expect(setCookie.mock.calls).toEqual([
      [
        NAME,
        expect.stringMatching(/^[\w-]{43}$/),
        {
          httpOnly: true,
          secure: true,
          sameSite: "lax",
          path: "/",
          maxAge: 34_560_000,
        },
      ],
    ]);
    expect(await currentViewer(container)).toEqual({
      kind: "guest",
      userId: first,
    });
  });

  it("starts anew where the session is gone", async () => {
    cookies.set(NAME, "unknown");
    await withNewUser(container, async () => null);
    expect(cookies.get(NAME)).not.toBe("unknown");
    expect(await currentViewer(container)).toMatchObject({ kind: "guest" });
  });

  it("works for an account", async () => {
    const user = member(1, "a@example.com");
    unwrapVoid(await repositories.users.insert(user));
    const { token, hash } = container.tokenGenerator.generate();
    await repositories.sessions.insert({
      tokenHash: hash,
      userId: user.id,
      createdAt: new Date(),
    });
    cookies.set(NAME, token);
    expect(await withNewUser(container, async (id) => id)).toBe(user.id);
    expect(setCookie).not.toHaveBeenCalled();
  });

  it("refuses more guests than an address may start", async () => {
    const work = vi.fn(async () => ({ kind: "Saved" }) as const);
    const start = () => {
      cookies.clear();
      return withNewUser(container, work);
    };
    // The limit of `vitest.config.integration.ts`.
    await start();
    await start();
    expect(await start()).toEqual({ kind: "TooManyGuests" });
    expect(work).toHaveBeenCalledTimes(2);
    expect(cookies.size).toBe(0);
  });
});

describe("withUser", () => {
  it("answers for a visitor without starting a guest", async () => {
    expect(await withUser(container, async () => "records", "none")).toBe(
      "none",
    );
    expect(setCookie).not.toHaveBeenCalled();
  });

  it("works for the guest of the device", async () => {
    const id = await withNewUser(container, async (userId) => userId);
    expect(await withUser(container, async (userId) => userId, null)).toBe(id);
  });
});

describe("renewUserCookie", () => {
  it("sends the same token again, and nothing to a visitor", () => {
    renewUserCookie();
    expect(setCookie).not.toHaveBeenCalled();
    cookies.set(NAME, "token");
    renewUserCookie();
    expect(setCookie).toHaveBeenCalledExactlyOnceWith(
      NAME,
      "token",
      expect.objectContaining({ maxAge: 34_560_000 }),
    );
  });
});

it("limits the saves by URL of an address", async () => {
  // The limit of `vitest.config.integration.ts`.
  expect(await allowsIntake(container)).toBe(true);
  expect(await allowsIntake(container)).toBe(true);
  expect(await allowsIntake(container)).toBe(false);
});

describe("allowsLoginMail", () => {
  it("limits the mails that one address asks for", async () => {
    const answers: boolean[] = [];
    for (let n = 0; n < 4; n++) {
      answers.push(
        await allowsLoginMail(container, email(`ip${n}@example.com`)),
      );
    }
    expect(answers).toEqual([true, true, true, false]);
  });

  it("limits the mails to one email, wherever they are asked from", async () => {
    const answers: boolean[] = [];
    for (let n = 0; n < 3; n++) {
      address.value = `203.0.113.${n}`;
      answers.push(await allowsLoginMail(container, email("one@example.com")));
    }
    expect(answers).toEqual([true, true, false]);
    expect(await allowsLoginMail(container, email("two@example.com"))).toBe(
      true,
    );
  });
});

describe("signIn and signOut", () => {
  const issueLink = async () => {
    const { token, hash } = container.tokenGenerator.generate();
    await repositories.loginLinks.insert({
      tokenHash: hash,
      email: email("a@example.com"),
      requestedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      status: { kind: "pending" },
    });
    return token;
  };

  it("makes the guest of the device an account, with a new token", async () => {
    const guestId = await withNewUser(container, async (userId) => userId);
    const before = cookies.get(NAME);
    // The answer goes to the browser, where scripts must not see the token.
    expect(await signIn(container, await issueLink())).toEqual({
      kind: "LoggedIn",
    });
    expect(cookies.get(NAME)).not.toBe(before);
    expect(await currentViewer(container)).toMatchObject({
      kind: "member",
      userId: guestId,
      email: "a@example.com",
    });
  });

  it("keeps the user of the device when the link can't be used", async () => {
    await withNewUser(container, async () => null);
    const before = cookies.get(NAME);
    setCookie.mockClear();
    expect(await signIn(container, "unknown")).toEqual({
      kind: "LinkNotFound",
    });
    expect(setCookie).not.toHaveBeenCalled();
    expect(cookies.get(NAME)).toBe(before);
  });

  it("ends the session, and takes the cookie away", async () => {
    await signIn(container, await issueLink());
    const token = cookies.get(NAME) ?? "";
    setCookie.mockClear();
    await signOut(container);
    expect(setCookie.mock.calls).toEqual([
      [
        NAME,
        "",
        { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 },
      ],
    ]);
    expect(await currentViewer(container)).toEqual({ kind: "visitor" });
    cookies.set(NAME, token);
    expect(await currentViewer(container)).toEqual({ kind: "visitor" });
  });
});
