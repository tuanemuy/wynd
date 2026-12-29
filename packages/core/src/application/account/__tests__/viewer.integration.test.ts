import {
  at,
  member,
  repositories,
  unwrapVoid,
  userId,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import type { User } from "@repo/core/domain/account/entity";
import { describe, expect, it } from "vitest";
import { container } from "../../__tests__/container";
import { resolveViewer } from "../resolveViewer";
import { startGuest } from "../startGuest";

const resolve = (token: string | null) =>
  resolveViewer({ container, input: { token } });

const start = async (now = new Date()) => {
  const result = await startGuest({
    container: { ...container, clock: { now: () => now } },
  });
  if (result.kind !== "Started") throw new Error(result.kind);
  return result;
};

/** Adds an account with a session, and returns the token. */
const signIn = async (user: User) => {
  unwrapVoid(await repositories.users.insert(user));
  const { token, hash } = container.tokenGenerator.generate();
  await repositories.sessions.insert({
    tokenHash: hash,
    userId: user.id,
    createdAt: at("10:00"),
  });
  return token;
};

describe("startGuest", () => {
  it("TC-account-startGuest-01 creates a guest with a session", async () => {
    const now = new Date("2026-12-05T10:00:00Z");
    const { userId: id, token } = await start(now);
    expect(await repositories.users.findById(id)).toEqual({
      kind: "guest",
      id,
      createdAt: now,
    });
    const tokenHash = container.tokenGenerator.hash(token);
    expect(await repositories.sessions.find(tokenHash)).toEqual({
      tokenHash,
      userId: id,
      createdAt: now,
    });
    expect(await resolve(token)).toEqual({ kind: "guest", userId: id });
  });

  it("creates another guest each time", async () => {
    expect((await start()).userId).not.toBe((await start()).userId);
  });
});

describe("resolveViewer", () => {
  it("TC-account-resolveViewer-01 finds a visitor without a token", async () => {
    expect(await resolve(null)).toEqual({ kind: "visitor" });
  });

  it("TC-account-resolveViewer-02 finds the guest of a device", async () => {
    const { userId: id, token } = await start();
    await start();
    expect(await resolve(token)).toEqual({ kind: "guest", userId: id });
  });

  it("TC-account-resolveViewer-03 finds an account that is no admin", async () => {
    const token = await signIn(member(1, "a@example.com"));
    expect(await resolve(token)).toEqual({
      kind: "member",
      userId: userId(1),
      email: "a@example.com",
      admin: null,
    });
  });

  it("TC-account-resolveViewer-04 finds an admin", async () => {
    const token = await signIn(member(1, "ops@example.com", { role: "admin" }));
    expect(await resolve(token)).toEqual({
      kind: "member",
      userId: userId(1),
      email: "ops@example.com",
      admin: { userId: userId(1) },
    });
  });

  // The row for the token of a store owner comes with their sign-in.
  it("takes an unknown token for a visitor", async () => {
    await start();
    expect(await resolve(container.tokenGenerator.generate().token)).toEqual({
      kind: "visitor",
    });
    expect(await resolve("")).toEqual({ kind: "visitor" });
  });
});
