import { describe, expect, it } from "vitest";
import {
  at,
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

const { users, loginLinks } = repositories;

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

  // The rows that also call `findByEmail` or `update` come with those methods.
  it("refuses a second account with an email, also when they race", async () => {
    const both = [
      member(1, "a@example.com"),
      member(2, "a@example.com"),
    ] as const;
    const { winner, loser, results } = await race(
      users.insert(both[0]),
      users.insert(both[1]),
    );
    expect(results[loser]).toEqual(failure("EmailConflict"));
    expect(await users.findById(userId(winner + 1))).toEqual(both[winner]);
    expect(await users.findById(userId(loser + 1))).toBeNull();
  });

  it("frees the email of a deleted account", async () => {
    unwrapVoid(await users.insert(member(1, "a@example.com")));
    expect(await users.delete(u1)).toBe(true);
    expect(await users.findById(u1)).toBeNull();
    expect(await users.insert(member(2, "a@example.com"))).toEqual(OK);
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
});
