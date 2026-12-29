import type {
  LoginLink,
  OwnerSession,
  User,
  UserSession,
} from "@repo/core/domain/account/entity";
import type { TokenHash } from "@repo/core/domain/account/valueObject";
import type { OwnerActor } from "@repo/core/domain/shared/actor";
import type { UserId } from "@repo/core/domain/shared/id";
import { beforeEach, describe, expect, it } from "vitest";
import {
  at,
  email,
  failure,
  guest,
  loginLink,
  member,
  OK,
  race,
  repositories,
  tokenHash,
  unwrapVoid,
  used,
  userId,
} from "./fixtures";

const { users, sessions, loginLinks, ownerSessions } = repositories;

const [u1, u2] = [userId(1), userId(2)];

describe("UserRepository", () => {
  it("TC-ports-userRepository-01 adds a guest", async () => {
    expect(await users.insert(guest(1))).toEqual(OK);
    expect(await users.findById(u1)).toEqual(guest(1));
  });

  it("TC-ports-userRepository-03 keeps the role of an admin", async () => {
    const admin = member(1, "admin@example.com", { role: "admin" });
    unwrapVoid(await users.insert(admin));
    expect(await users.findById(u1)).toEqual(admin);
  });

  it("TC-ports-userRepository-06 adds several guests", async () => {
    unwrapVoid(await users.insert(guest(1)));
    expect(await users.insert(guest(2))).toEqual(OK);
    expect(await users.findById(u1)).toEqual(guest(1));
    expect(await users.findById(u2)).toEqual(guest(2));
  });

  it("TC-ports-userRepository-08 refuses an id that is taken", async () => {
    unwrapVoid(await users.insert(guest(1)));
    expect(await users.insert(guest(1, at("12:00")))).toEqual(
      failure("DuplicateId"),
    );
    expect(await users.findById(u1)).toEqual(guest(1));
  });

  it("TC-ports-userRepository-18 tells when there is no user to delete", async () => {
    expect(await users.delete(u1)).toBe(false);
  });

  it("TC-ports-userRepository-20 reports a taken id before a taken email", async () => {
    const first = member(1, "a@example.com");
    unwrapVoid(await users.insert(first));
    const second = member(1, "a@example.com", { createdAt: at("12:00") });
    expect(await users.insert(second)).toEqual(failure("DuplicateId"));
    expect(await users.findById(u1)).toEqual(first);
  });

  const A = "a@example.com";
  const B = "b@example.com";
  const [a, b] = [email(A), email(B)];
  const add = async (...given: User[]) => {
    for (const user of given) unwrapVoid(await users.insert(user));
  };

  it("TC-ports-userRepository-02 adds an account", async () => {
    expect(await users.insert(member(1, A))).toEqual(OK);
    expect(await users.findById(u1)).toEqual(member(1, A));
    expect(await users.findByEmail(a)).toEqual(member(1, A));
  });

  it("TC-ports-userRepository-04 finds no user where there is none", async () => {
    expect(await users.findById(u1)).toBeNull();
    expect(await users.findByEmail(a)).toBeNull();
  });

  it("TC-ports-userRepository-05 finds no guest by email", async () => {
    await add(guest(1));
    expect(await users.findByEmail(a)).toBeNull();
  });

  it("TC-ports-userRepository-07 refuses a second account with an email", async () => {
    await add(member(1, A));
    expect(await users.insert(member(2, A))).toEqual(failure("EmailConflict"));
    expect(await users.findById(u2)).toBeNull();
    expect(await users.findByEmail(a)).toEqual(member(1, A));
  });

  it("TC-ports-userRepository-09 refuses a taken id with another email", async () => {
    await add(member(1, A));
    expect(await users.insert(member(1, B))).toEqual(failure("DuplicateId"));
    expect(await users.findById(u1)).toMatchObject({ email: A });
    expect(await users.findByEmail(b)).toBeNull();
  });

  it("TC-ports-userRepository-10 lets one of two accounts take an email", async () => {
    const both = [member(1, A), member(2, A)] as const;
    const { winner, loser, results } = await race(
      users.insert(both[0]),
      users.insert(both[1]),
    );
    expect(results[loser]).toEqual(failure("EmailConflict"));
    expect(await users.findByEmail(a)).toEqual(both[winner]);
    expect(await users.findById(userId(loser + 1))).toBeNull();
  });

  it("TC-ports-userRepository-11 turns a guest into an account", async () => {
    await add(guest(1));
    expect(await users.update(member(1, A))).toEqual(OK);
    expect(await users.findById(u1)).toEqual(member(1, A));
    expect(await users.findByEmail(a)).toEqual(member(1, A));
  });

  it("TC-ports-userRepository-12 changes an email", async () => {
    await add(member(1, A));
    expect(await users.update(member(1, B))).toEqual(OK);
    expect(await users.findByEmail(b)).toEqual(member(1, B));
    expect(await users.findByEmail(a)).toBeNull();
  });

  it("TC-ports-userRepository-13 changes a role and keeps the email", async () => {
    await add(member(1, A));
    expect(await users.update(member(1, A, { role: "admin" }))).toEqual(OK);
    expect(await users.findById(u1)).toMatchObject({ role: "admin" });
  });

  it("TC-ports-userRepository-14 refuses to update an unknown user", async () => {
    expect(await users.update(guest(1))).toEqual(failure("NotFound"));
    expect(await users.findById(u1)).toBeNull();
  });

  it("TC-ports-userRepository-15 refuses an update to a taken email", async () => {
    await add(member(1, A), guest(2));
    expect(await users.update(member(2, A))).toEqual(failure("EmailConflict"));
    expect(await users.findById(u2)).toEqual(guest(2));
    expect(await users.findByEmail(a)).toEqual(member(1, A));
  });

  it("TC-ports-userRepository-16 lets the last update win", async () => {
    await add(member(1, A));
    const read = await users.findById(u1);
    if (read?.kind !== "member") throw new Error("Expected an account");
    expect(await users.update({ ...read, role: "admin" })).toEqual(OK);
    expect(await users.update(read)).toEqual(OK);
    expect(await users.findById(u1)).toMatchObject({ role: "member" });
  });

  it("TC-ports-userRepository-17 deletes an account", async () => {
    await add(member(1, A));
    expect(await users.delete(u1)).toBe(true);
    expect(await users.findById(u1)).toBeNull();
    expect(await users.findByEmail(a)).toBeNull();
  });

  it("TC-ports-userRepository-19 frees the email of a deleted account", async () => {
    await add(member(1, A));
    await users.delete(u1);
    expect(await users.insert(member(2, A))).toEqual(OK);
    expect(await users.findByEmail(a)).toEqual(member(2, A));
  });

  it("TC-ports-userRepository-21 reports an unknown user before a taken email", async () => {
    await add(member(1, A));
    expect(await users.update(member(2, A))).toEqual(failure("NotFound"));
    expect(await users.findById(u2)).toBeNull();
    expect(await users.findByEmail(a)).toEqual(member(1, A));
  });
});

describe("UserSessionRepository", () => {
  const [h1, h2, h3] = [tokenHash("h1"), tokenHash("h2"), tokenHash("h3")];
  const session = (hash: TokenHash, user: UserId): UserSession => ({
    tokenHash: hash,
    userId: user,
    createdAt: at("10:00"),
  });

  beforeEach(async () => {
    for (const n of [1, 2]) unwrapVoid(await users.insert(guest(n)));
  });

  it("TC-ports-userSessionRepository-01 adds a session", async () => {
    await sessions.insert(session(h1, u1));
    expect(await sessions.find(h1)).toEqual(session(h1, u1));
  });

  it("TC-ports-userSessionRepository-02 finds no unknown session", async () => {
    expect(await sessions.find(h1)).toBeNull();
  });

  it("TC-ports-userSessionRepository-03 deletes one session", async () => {
    await sessions.insert(session(h1, u1));
    await sessions.insert(session(h2, u1));
    await sessions.delete(h1);
    expect(await sessions.find(h1)).toBeNull();
    expect(await sessions.find(h2)).toEqual(session(h2, u1));
  });

  it("TC-ports-userSessionRepository-04 deletes an unknown session without an error", async () => {
    await expect(sessions.delete(h1)).resolves.toBeUndefined();
  });

  it("TC-ports-userSessionRepository-05 deletes all sessions of a user", async () => {
    await sessions.insert(session(h1, u1));
    await sessions.insert(session(h2, u1));
    await sessions.insert(session(h3, u2));
    expect(await sessions.deleteByUser(u1)).toBe(2);
    expect(await sessions.find(h1)).toBeNull();
    expect(await sessions.find(h2)).toBeNull();
    expect(await sessions.find(h3)).toEqual(session(h3, u2));
  });

  it("TC-ports-userSessionRepository-06 leaves the sessions of others", async () => {
    await sessions.insert(session(h1, u2));
    expect(await sessions.deleteByUser(u1)).toBe(0);
    expect(await sessions.find(h1)).toEqual(session(h1, u2));
  });

  it("TC-ports-userSessionRepository-07 forgets a session at once", async () => {
    await sessions.insert(session(h1, u1));
    await sessions.deleteByUser(u1);
    expect(await sessions.find(h1)).toBeNull();
  });
});

describe("LoginLinkRepository", () => {
  const [L, M] = [loginLink("h1"), loginLink("h2")];
  const [h1, h2] = [tokenHash("h1"), tokenHash("h2")];

  it("TC-ports-loginLinkRepository-01 adds a link", async () => {
    await loginLinks.insert(L);
    expect(await loginLinks.find(h1)).toEqual(L);
  });

  it("TC-ports-loginLinkRepository-02 finds no unknown link", async () => {
    expect(await loginLinks.find(h1)).toBeNull();
  });

  it("TC-ports-loginLinkRepository-03 marks a link as used", async () => {
    await loginLinks.insert(L);
    expect(await loginLinks.markUsed(used(L, "10:05"))).toEqual(OK);
    expect(await loginLinks.find(h1)).toEqual(used(L, "10:05"));
  });

  it("TC-ports-loginLinkRepository-04 refuses to use a link twice", async () => {
    await loginLinks.insert(L);
    unwrapVoid(await loginLinks.markUsed(used(L, "10:05")));
    expect(await loginLinks.markUsed(used(L, "10:07"))).toEqual(
      failure("AlreadyUsed"),
    );
    expect(await loginLinks.find(h1)).toEqual(used(L, "10:05"));
  });

  it("TC-ports-loginLinkRepository-05 lets one of two uses win", async () => {
    await loginLinks.insert(L);
    const both = [used(L, "10:05"), used(L, "10:06")] as const;
    const { winner, loser, results } = await race(
      loginLinks.markUsed(both[0]),
      loginLinks.markUsed(both[1]),
    );
    expect(results[loser]).toEqual(failure("AlreadyUsed"));
    expect(await loginLinks.find(h1)).toEqual(both[winner]);
  });

  it("TC-ports-loginLinkRepository-06 leaves the other links alone", async () => {
    await loginLinks.insert(L);
    await loginLinks.insert(M);
    unwrapVoid(await loginLinks.markUsed(used(L, "10:05")));
    expect(await loginLinks.find(h2)).toEqual(M);
  });

  it("TC-ports-loginLinkRepository-14 refuses to use an unknown link", async () => {
    await loginLinks.insert(M);
    expect(await loginLinks.markUsed(used(L, "10:05"))).toEqual(
      failure("NotFound"),
    );
    expect(await loginLinks.find(h1)).toBeNull();
    expect(await loginLinks.find(h2)).toEqual(M);
  });

  const pending = (hash: string, expiresAt: string): LoginLink => ({
    ...loginLink(hash),
    expiresAt: at(expiresAt),
  });
  const add = async (...links: readonly LoginLink[]) => {
    for (const link of links) await loginLinks.insert(link);
  };
  const addUsed = async (link: LoginLink) => {
    await add(link);
    unwrapVoid(await loginLinks.markUsed(used(link, "09:30")));
  };
  const kept = async (...hashes: readonly string[]) => {
    const found = await Promise.all(
      hashes.map((hash) => loginLinks.find(tokenHash(hash))),
    );
    return hashes.filter((_, index) => found[index] !== null);
  };

  it("TC-ports-loginLinkRepository-07 deletes the expired and the used links", async () => {
    await add(pending("h1", "09:59"), pending("h2", "10:00"));
    await add(pending("h3", "10:01"));
    await addUsed(pending("h4", "10:30"));
    expect(await loginLinks.deleteStale(at("10:00"), 1000)).toBe(3);
    expect(await kept("h1", "h2", "h3", "h4")).toEqual(["h3"]);
  });

  it("TC-ports-loginLinkRepository-08 keeps a link that can be used", async () => {
    await add(pending("h1", "10:15"));
    expect(await loginLinks.deleteStale(at("10:00"), 1000)).toBe(0);
    expect(await kept("h1")).toEqual(["h1"]);
  });

  it("TC-ports-loginLinkRepository-09 deletes nothing where there is nothing", async () => {
    expect(await loginLinks.deleteStale(at("10:00"), 1000)).toBe(0);
  });

  it("TC-ports-loginLinkRepository-10 deletes one link", async () => {
    await add(pending("h1", "09:00"));
    expect(await loginLinks.deleteStale(at("10:00"), 1)).toBe(1);
    expect(await kept("h1")).toEqual([]);
  });

  it("TC-ports-loginLinkRepository-11 deletes as many as the limit", async () => {
    await add(...["h1", "h2", "h3"].map((hash) => pending(hash, "09:00")));
    expect(await loginLinks.deleteStale(at("10:00"), 3)).toBe(3);
    expect(await kept("h1", "h2", "h3")).toEqual([]);
  });

  it("TC-ports-loginLinkRepository-12 goes on where the limit stopped it", async () => {
    await add(pending("h1", "09:00"), pending("h2", "09:00"));
    await addUsed(pending("h3", "10:30"));
    await addUsed(pending("h4", "10:30"));
    await add(pending("h9", "10:30"));
    expect(await loginLinks.deleteStale(at("10:00"), 3)).toBe(3);
    expect(await loginLinks.deleteStale(at("10:00"), 3)).toBe(1);
    expect(await kept("h1", "h2", "h3", "h4", "h9")).toEqual(["h9"]);
  });

  it("TC-ports-loginLinkRepository-13 deletes 1000 links at once", async () => {
    const hashes = Array.from({ length: 1001 }, (_, index) => `h${index}`);
    await Promise.all(hashes.map((hash) => add(pending(hash, "09:00"))));
    expect(await loginLinks.deleteStale(at("10:00"), 1000)).toBe(1000);
    expect(await loginLinks.deleteStale(at("10:00"), 1000)).toBe(1);
  });

  it("TC-ports-loginLinkRepository-15 refuses a limit of zero", async () => {
    await add(pending("h1", "09:00"));
    await expect(loginLinks.deleteStale(at("10:00"), 0)).rejects.toThrow(
      "limit",
    );
    await expect(loginLinks.deleteStale(at("10:00"), 1001)).rejects.toThrow(
      "limit",
    );
    expect(await kept("h1")).toEqual(["h1"]);
  });
});

describe("OwnerSessionRepository", () => {
  const O1 = {
    identity: { provider: "instagram", accountId: "17841400000000001" },
    handle: "cafe_wynd",
  } as OwnerActor;
  const session = (
    hash: string,
    expiresAt: Date,
    createdAt = new Date(expiresAt.getTime() - 60_000),
  ): OwnerSession => ({
    tokenHash: tokenHash(hash),
    owner: O1,
    createdAt,
    expiresAt,
  });
  const add = (...added: OwnerSession[]) =>
    Promise.all(added.map((one) => ownerSessions.insert(one)));
  const kept = async (...hashes: string[]) => {
    const found = await Promise.all(
      hashes.map((hash) => ownerSessions.find(tokenHash(hash))),
    );
    return hashes.filter((_, index) => found[index]);
  };

  it("TC-ports-ownerSessionRepository-01 adds a session", async () => {
    const added = session("h1", at("22:00"), at("10:00"));
    await ownerSessions.insert(added);
    expect(await ownerSessions.find(tokenHash("h1"))).toEqual(added);
  });

  it("TC-ports-ownerSessionRepository-02 finds no unknown session", async () => {
    expect(await ownerSessions.find(tokenHash("h1"))).toBeNull();
  });

  it("TC-ports-ownerSessionRepository-03 finds a session that expired", async () => {
    const past = session("h1", new Date("2020-01-01T10:00:00.000Z"));
    await ownerSessions.insert(past);
    expect(await ownerSessions.find(tokenHash("h1"))).toEqual(past);
  });

  it("TC-ports-ownerSessionRepository-04 deletes those that are no longer active", async () => {
    await add(
      session("h2", at("09:59")),
      session("h3", at("10:00")),
      session("h4", at("10:01")),
    );
    expect(await ownerSessions.deleteExpired(at("10:00"), 1000)).toBe(2);
    expect(await kept("h2", "h3", "h4")).toEqual(["h4"]);
  });

  it("TC-ports-ownerSessionRepository-05 keeps an active session", async () => {
    await add(session("h1", at("11:00")));
    expect(await ownerSessions.deleteExpired(at("10:00"), 1000)).toBe(0);
    expect(await kept("h1")).toEqual(["h1"]);
  });

  it("TC-ports-ownerSessionRepository-06 deletes nothing where there is nothing", async () => {
    expect(await ownerSessions.deleteExpired(at("10:00"), 1000)).toBe(0);
  });

  it("TC-ports-ownerSessionRepository-07 deletes one session", async () => {
    await add(session("h1", at("09:00")));
    expect(await ownerSessions.deleteExpired(at("10:00"), 1)).toBe(1);
    expect(await kept("h1")).toEqual([]);
  });

  it("TC-ports-ownerSessionRepository-08 deletes as many as the limit", async () => {
    const hashes = ["h1", "h2", "h3"];
    await add(...hashes.map((hash) => session(hash, at("09:00"))));
    expect(await ownerSessions.deleteExpired(at("10:00"), 3)).toBe(3);
    expect(await kept(...hashes)).toEqual([]);
  });

  it("TC-ports-ownerSessionRepository-09 goes on where the limit stopped it", async () => {
    const hashes = ["h1", "h2", "h3", "h4"];
    await add(...hashes.map((hash) => session(hash, at("09:00"))));
    await add(session("h9", at("11:00")));
    expect(await ownerSessions.deleteExpired(at("10:00"), 3)).toBe(3);
    expect(await ownerSessions.deleteExpired(at("10:00"), 3)).toBe(1);
    expect(await kept(...hashes, "h9")).toEqual(["h9"]);
  });

  it("TC-ports-ownerSessionRepository-10 deletes 1000 sessions at once", async () => {
    const hashes = Array.from({ length: 1001 }, (_, index) => `h${index}`);
    await add(...hashes.map((hash) => session(hash, at("09:00"))));
    expect(await ownerSessions.deleteExpired(at("10:00"), 1000)).toBe(1000);
    expect(await ownerSessions.deleteExpired(at("10:00"), 1000)).toBe(1);
  });

  it("TC-ports-ownerSessionRepository-11 refuses a limit over 1000", async () => {
    await add(session("h1", at("09:00")));
    for (const limit of [0, 1001]) {
      await expect(
        ownerSessions.deleteExpired(at("10:00"), limit),
      ).rejects.toThrow("limit");
    }
    expect(await kept("h1")).toEqual(["h1"]);
  });
});
