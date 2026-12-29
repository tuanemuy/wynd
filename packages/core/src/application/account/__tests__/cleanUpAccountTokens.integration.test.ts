import {
  guest,
  loginLink,
  repositories,
  tokenHash,
  used,
  userId,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { describe, expect, it, vi } from "vitest";
import { X } from "../../__tests__/actors";
import { container } from "../../__tests__/container";
import type { Container } from "../../di/types";
import { cleanUpAccountTokens } from "../cleanUpAccountTokens";

const { loginLinks, ownerSessions, sessions, users } = repositories;
const NOW = new Date("2026-12-05T12:00:00Z");
const on = (time: string) => new Date(`2026-12-05T${time}Z`);
const run = (repos: Partial<Container["repositories"]> = {}) =>
  cleanUpAccountTokens({
    container: {
      ...container,
      clock: { now: () => NOW },
      repositories: { ...repositories, ...repos },
    },
  });

describe("cleanUpAccountTokens", () => {
  it("TC-account-cleanUpAccountTokens-01 deletes what is expired or used", async () => {
    const session = (hash: string, expiresAt: Date) => ({
      tokenHash: tokenHash(hash),
      owner: X,
      createdAt: new Date("2026-11-30T00:00:00Z"),
      expiresAt,
    });
    const A1 = session("A1", on("20:00:00"));
    for (const each of [
      session("E1", on("11:00:00")),
      session("E2", new Date("2026-12-01T00:00:00Z")),
      A1,
    ]) {
      await ownerSessions.insert(each);
    }
    await users.insert(guest(1));
    const U1 = {
      tokenHash: tokenHash("U1"),
      userId: userId(1),
      createdAt: new Date("2025-01-01T00:00:00Z"),
    };
    await sessions.insert(U1);
    const link = (hash: string, time: string) => ({
      ...loginLink(hash),
      requestedAt: on("11:00:00"),
      expiresAt: on(time),
    });
    const L2 = link("L2", "12:05:00");
    const L3 = link("L3", "12:10:00");
    for (const each of [link("L1", "11:30:00"), L2, L3]) {
      await loginLinks.insert(each);
    }
    await loginLinks.markUsed({
      ...used(L2, "11:55"),
      expiresAt: L2.expiresAt,
    });

    expect(await run()).toEqual({ sessions: 2, links: 2 });
    expect(await ownerSessions.find(tokenHash("E1"))).toBeNull();
    expect(await ownerSessions.find(tokenHash("E2"))).toBeNull();
    expect(await ownerSessions.find(A1.tokenHash)).toEqual(A1);
    expect(await sessions.find(U1.tokenHash)).toEqual(U1);
    expect(await loginLinks.find(tokenHash("L1"))).toBeNull();
    expect(await loginLinks.find(tokenHash("L2"))).toBeNull();
    expect(await loginLinks.find(L3.tokenHash)).toEqual(L3);

    expect(await run()).toEqual({ sessions: 0, links: 0 });
  });

  it("deletes what expires at this moment, and not what expires after it", async () => {
    const after = new Date(NOW.getTime() + 1);
    for (const [hash, expiresAt] of [
      ["now", NOW],
      ["after", after],
    ] as const) {
      await ownerSessions.insert({
        tokenHash: tokenHash(hash),
        owner: X,
        createdAt: on("11:00:00"),
        expiresAt,
      });
      await loginLinks.insert({
        ...loginLink(hash),
        requestedAt: on("11:00:00"),
        expiresAt,
      });
    }
    expect(await run()).toEqual({ sessions: 1, links: 1 });
    for (const { find } of [ownerSessions, loginLinks]) {
      expect(await find(tokenHash("now"))).toBeNull();
      expect((await find(tokenHash("after")))?.expiresAt).toEqual(after);
    }
  });

  it("deletes portion after portion until none is left", async () => {
    const deleteExpired = vi
      .fn(async () => 0)
      .mockResolvedValueOnce(1000)
      .mockResolvedValueOnce(3);
    expect(
      await run({ ownerSessions: { ...ownerSessions, deleteExpired } }),
    ).toEqual({ sessions: 1003, links: 0 });
    expect(deleteExpired.mock.calls).toEqual([
      [NOW, 1000],
      [NOW, 1000],
      [NOW, 1000],
    ]);
  });

  it("leaves what is over the portions of a run to the next one", async () => {
    const deleteStale = vi.fn(async () => 1000);
    expect(await run({ loginLinks: { ...loginLinks, deleteStale } })).toEqual({
      sessions: 0,
      links: 50_000,
    });
    expect(deleteStale).toHaveBeenCalledTimes(50);
  });
});
