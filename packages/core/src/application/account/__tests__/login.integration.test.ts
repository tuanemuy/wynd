import {
  addStore,
  email,
  guest,
  member,
  publishedStore,
  repositories,
  save,
  storeId,
  unwrapVoid,
  userId,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { createSampleMailbox } from "@repo/core/adapters/sample/mailer";
import { LoginLink, type User } from "@repo/core/domain/account/entity";
import type { UserId } from "@repo/core/domain/shared/id";
import { loginTokenIn } from "@repo/core/lib/loginUrl";
import { describe, expect, it } from "vitest";
import { container as real } from "../../__tests__/container";
import type { Container } from "../../di/types";
import { completeLogin } from "../completeLogin";
import { logout } from "../logout";
import { requestLoginLink } from "../requestLoginLink";
import { resolveViewer, type Viewer } from "../resolveViewer";

const at = (time: string) => new Date(`2026-12-05T${time}:00Z`);

const A_MAIL = "a@example.com";
const VISITOR: Viewer = { kind: "visitor" };
const guestViewer = (n: number): Viewer => ({
  kind: "guest",
  userId: userId(n),
});
const memberViewer = (n: number, address: string): Viewer => ({
  kind: "member",
  userId: userId(n),
  email: email(address),
  admin: null,
});

/** Runs at the given time. New accounts get the id 90. */
const containerAt = (time: string, overrides: Partial<Container> = {}) => ({
  ...real,
  clock: { now: () => at(time) },
  idGenerator: { newId: () => userId(90) },
  ...overrides,
});

const { hash } = real.tokenGenerator;

/** Adds a session, and returns its token. */
const signIn = async (id: UserId) => {
  const { token, hash: tokenHash } = real.tokenGenerator.generate();
  await repositories.sessions.insert({
    tokenHash,
    userId: id,
    createdAt: at("09:00"),
  });
  return token;
};

/** Adds a user, their saves and a session, and returns its token. */
const seedUser = async (user: User, n: number, stores: readonly number[]) => {
  unwrapVoid(await repositories.users.insert(user));
  for (const store of stores) {
    unwrapVoid(await repositories.saves.insert(save(n, store)));
  }
  return signIn(user.id);
};

/** Adds a link to log in as a@example.com until 10:15, and returns its token. */
const seedLink = async () => {
  const { token, hash: tokenHash } = real.tokenGenerator.generate();
  await repositories.loginLinks.insert(
    LoginLink.issue(tokenHash, email(A_MAIL), at("10:00")),
  );
  return token;
};

const addStores = async (...numbers: readonly number[]) => {
  for (const n of numbers) await addStore(publishedStore(n));
};

const complete = (
  linkToken: string,
  viewer: Viewer,
  sessionToken: string | null,
  container: Container = containerAt("10:05"),
) => completeLogin({ container, input: { linkToken, viewer, sessionToken } });

const loggedIn = async (result: ReturnType<typeof complete>) => {
  const answer = await result;
  if (answer.kind !== "LoggedIn") throw new Error(answer.kind);
  return answer;
};

const viewerOf = (token: string) =>
  resolveViewer({ container: real, input: { token } });
const sessionOf = (token: string) => repositories.sessions.find(hash(token));
const userOf = (n: number) => repositories.users.findById(userId(n));
const linkOf = (token: string) => repositories.loginLinks.find(hash(token));
const storesOf = async (n: number) =>
  (await repositories.saves.listByUser(userId(n)))
    .map((each) => each.storeId)
    .sort();
const stores = (...numbers: readonly number[]) => numbers.map(storeId);

describe("requestLoginLink", () => {
  const T = real.tokenGenerator.generate();

  /** Asks at 10:00, and tells what was mailed and stored. */
  async function request(viewer: Viewer, address: string, available = true) {
    const { mailer, mailsTo } = createSampleMailbox("wynd", available);
    const calls: Parameters<typeof mailer.sendLoginLink>[] = [];
    const container = containerAt("10:00", {
      tokenGenerator: { ...real.tokenGenerator, generate: () => T },
      mailer: {
        sendLoginLink: (...call) => {
          calls.push(call);
          return mailer.sendLoginLink(...call);
        },
      },
    });
    const result = await requestLoginLink({
      container,
      input: { viewer, email: address },
    });
    return {
      result,
      calls,
      mails: mailsTo(A_MAIL),
      link: await linkOf(T.token),
    };
  }

  const pendingLink = {
    tokenHash: T.hash,
    email: A_MAIL,
    requestedAt: at("10:00"),
    expiresAt: at("10:15"),
    status: { kind: "pending" },
  };

  it("TC-account-requestLoginLink-01 mails a link to a new address", async () => {
    const { result, calls, link } = await request(VISITOR, " A@Example.com ");
    expect(result).toEqual({ kind: "Sent" });
    expect(calls).toEqual([
      [A_MAIL, `${real.config.appUrl}/login?token=${T.token}`],
    ]);
    expect(link).toEqual(pendingLink);
  });

  it("TC-account-requestLoginLink-02 answers the same for an account", async () => {
    unwrapVoid(await repositories.users.insert(member(1, A_MAIL)));
    const { result, mails, link } = await request(guestViewer(2), A_MAIL);
    expect(result).toEqual({ kind: "Sent" });
    expect(mails).toHaveLength(1);
    expect(link).toEqual(pendingLink);
  });

  it("TC-account-requestLoginLink-03 refuses what is no address", async () => {
    const asked = await request(guestViewer(2), "a@example");
    expect(asked.result).toEqual({ kind: "InvalidEmail" });
    expect(asked.calls).toEqual([]);
    expect(asked.link).toBeNull();
  });

  it("TC-account-requestLoginLink-04 mails nothing to someone logged in", async () => {
    const asked = await request(memberViewer(1, A_MAIL), "b@example.com");
    expect(asked.result).toEqual({ kind: "AlreadyMember" });
    expect(asked.calls).toEqual([]);
    expect(asked.link).toBeNull();
  });

  it("TC-account-requestLoginLink-05 keeps the link of a mail that failed", async () => {
    const { result, link } = await request(VISITOR, A_MAIL, false);
    expect(result).toEqual({ kind: "MailUnavailable" });
    expect(link).toEqual(pendingLink);
  });

  it("mails a link that logs in, and leaves an earlier one usable", async () => {
    const mailbox = createSampleMailbox("wynd");
    const container = containerAt("10:00", { mailer: mailbox.mailer });
    const input = { viewer: VISITOR, email: A_MAIL };
    await requestLoginLink({ container, input });
    await requestLoginLink({ container, input });
    const tokens = mailbox
      .mailsTo(A_MAIL)
      .map(({ text }) => loginTokenIn(text, real.config.appUrl) ?? "");
    expect(new Set(tokens).size).toBe(2);
    for (const token of tokens) await loggedIn(complete(token, VISITOR, null));
  });
});

describe("completeLogin", () => {
  it("TC-account-completeLogin-01 makes the guest an account", async () => {
    await addStores(1, 2);
    const created = new Date("2026-11-01T00:00:00Z");
    const old = await seedUser(guest(1, created), 1, [1, 2]);
    const t = await seedLink();

    const { token, createdAccount } = await loggedIn(
      complete(t, guestViewer(1), old),
    );
    expect(createdAccount).toBe(true);
    expect(await userOf(1)).toEqual(member(1, A_MAIL, { createdAt: created }));
    expect(await storesOf(1)).toEqual(stores(1, 2));
    expect(await sessionOf(old)).toBeNull();
    expect(await sessionOf(token)).toMatchObject({
      userId: userId(1),
      createdAt: at("10:05"),
    });
    expect(await viewerOf(token)).toEqual(memberViewer(1, A_MAIL));
    expect((await linkOf(t))?.status).toEqual({
      kind: "used",
      usedAt: at("10:05"),
    });
  });

  it("TC-account-completeLogin-02 makes an account for a new device", async () => {
    const { token, createdAccount } = await loggedIn(
      complete(await seedLink(), VISITOR, null),
    );
    expect(createdAccount).toBe(true);
    expect(await repositories.users.findByEmail(email(A_MAIL))).toEqual(
      member(90, A_MAIL, { createdAt: at("10:05") }),
    );
    expect(await storesOf(90)).toEqual([]);
    expect(await viewerOf(token)).toEqual(memberViewer(90, A_MAIL));
  });

  it("TC-account-completeLogin-03 brings the records of the guest to the account", async () => {
    await addStores(1, 2, 3);
    await seedUser(member(1, A_MAIL), 1, [1, 3]);
    const old = await seedUser(guest(2), 2, [1, 2]);

    const { token, createdAccount } = await loggedIn(
      complete(await seedLink(), guestViewer(2), old),
    );
    expect(createdAccount).toBe(false);
    expect(await storesOf(1)).toEqual(stores(1, 2, 3));
    expect(await userOf(2)).toBeNull();
    expect(await storesOf(2)).toEqual([]);
    expect(await sessionOf(old)).toBeNull();
    expect(await viewerOf(token)).toEqual(memberViewer(1, A_MAIL));
  });

  it("TC-account-completeLogin-04 switches from another account", async () => {
    await addStores(1, 2);
    await seedUser(member(1, A_MAIL), 1, [1]);
    const old = await seedUser(member(2, "b@example.com"), 2, [2]);

    const { token, createdAccount } = await loggedIn(
      complete(await seedLink(), memberViewer(2, "b@example.com"), old),
    );
    expect(createdAccount).toBe(false);
    expect(await sessionOf(old)).toBeNull();
    expect(await viewerOf(token)).toEqual(memberViewer(1, A_MAIL));
    expect(await storesOf(1)).toEqual(stores(1));
    expect(await storesOf(2)).toEqual(stores(2));
    expect(await userOf(2)).toEqual(member(2, "b@example.com"));
  });

  it("TC-account-completeLogin-05 knows no such link", async () => {
    const old = await seedUser(guest(1), 1, []);
    const { token: x } = real.tokenGenerator.generate();
    expect(await complete(x, guestViewer(1), old)).toEqual({
      kind: "LinkNotFound",
    });
    expect(await viewerOf(old)).toEqual(guestViewer(1));
  });

  it("TC-account-completeLogin-06 refuses an expired link", async () => {
    const old = await seedUser(guest(1), 1, []);
    const t = await seedLink();
    expect(
      await complete(t, guestViewer(1), old, containerAt("10:20")),
    ).toEqual({ kind: "LinkExpired" });
    expect((await linkOf(t))?.status).toEqual({ kind: "pending" });
    expect(await userOf(1)).toEqual(guest(1));
    expect(await repositories.users.findByEmail(email(A_MAIL))).toBeNull();
    expect(await viewerOf(old)).toEqual(guestViewer(1));
  });

  it("TC-account-completeLogin-07 refuses a used link", async () => {
    await addStores(1);
    const old = await seedUser(guest(1), 1, [1]);
    const t = await seedLink();
    const link = await linkOf(t);
    if (!link) throw new Error("Expected a link");
    unwrapVoid(
      await repositories.loginLinks.markUsed({
        ...link,
        status: { kind: "used", usedAt: at("10:03") },
      }),
    );

    expect(await complete(t, guestViewer(1), old)).toEqual({
      kind: "LinkUsed",
    });
    expect(await userOf(1)).toEqual(guest(1));
    expect(await storesOf(1)).toEqual(stores(1));
    expect(await viewerOf(old)).toEqual(guestViewer(1));
  });

  it("TC-account-completeLogin-08 lets one of two devices use a link", async () => {
    const tokens = [
      await seedUser(guest(1), 1, []),
      await seedUser(guest(2), 2, []),
    ] as const;
    const t = await seedLink();
    const results = await Promise.all([
      complete(t, guestViewer(1), tokens[0]),
      complete(t, guestViewer(2), tokens[1]),
    ]);
    expect(results.map(({ kind }) => kind).sort()).toEqual([
      "LinkUsed",
      "LoggedIn",
    ]);
    const [winner, loser, loserToken] =
      results[0].kind === "LoggedIn"
        ? ([1, 2, tokens[1]] as const)
        : ([2, 1, tokens[0]] as const);
    expect(await repositories.users.findByEmail(email(A_MAIL))).toEqual(
      member(winner, A_MAIL),
    );
    expect(await userOf(loser)).toEqual(guest(loser));
    expect(await viewerOf(loserToken)).toEqual(guestViewer(loser));
  });

  it("uses a link until the moment it expires", async () => {
    const t = await seedLink();
    expect(await complete(t, VISITOR, null, containerAt("10:15"))).toEqual({
      kind: "LinkExpired",
    });
    const lastMoment = {
      now: () => new Date(at("10:15").getTime() - 1),
    };
    await loggedIn(
      complete(t, VISITOR, null, containerAt("10:05", { clock: lastMoment })),
    );
  });

  it("logs in again to the same account with a new session", async () => {
    const old = await seedUser(member(1, A_MAIL), 1, []);
    const { token, createdAccount } = await loggedIn(
      complete(await seedLink(), memberViewer(1, A_MAIL), old),
    );
    expect(createdAccount).toBe(false);
    expect(await viewerOf(old)).toEqual(VISITOR);
    expect(await viewerOf(token)).toEqual(memberViewer(1, A_MAIL));
  });

  it("logs in a guest who is gone as a new device", async () => {
    const { token } = await loggedIn(
      complete(await seedLink(), guestViewer(7), "gone"),
    );
    expect(await viewerOf(token)).toEqual(memberViewer(90, A_MAIL));
  });

  it("ends the session of a guest on every tab once they are part of an account", async () => {
    await seedUser(member(1, A_MAIL), 1, []);
    const old = await seedUser(guest(2), 2, []);
    const other = await signIn(userId(2));
    await loggedIn(complete(await seedLink(), guestViewer(2), old));
    expect(await sessionOf(other)).toBeNull();
  });

  it("makes one account when two links of a new email are used at once", async () => {
    const links = [await seedLink(), await seedLink()] as const;
    const answers = await Promise.all([
      loggedIn(complete(links[0], VISITOR, null)),
      loggedIn(
        complete(
          links[1],
          VISITOR,
          null,
          containerAt("10:05", { idGenerator: { newId: () => userId(91) } }),
        ),
      ),
    ]);
    const viewers = await Promise.all(
      answers.map(({ token }) => viewerOf(token)),
    );
    expect(viewers[0]).toEqual(viewers[1]);
    expect(answers.filter((each) => each.createdAccount)).toHaveLength(1);
  });
});

describe("logout", () => {
  const run = (sessionToken: string) =>
    logout({ container: real, input: { sessionToken } });

  it("TC-account-logout-01 logs out one device and keeps the records", async () => {
    await addStores(1, 2);
    const t1 = await seedUser(member(1, A_MAIL), 1, [1, 2]);
    const t2 = await signIn(userId(1));
    expect(await run(t1)).toEqual({ kind: "LoggedOut" });
    expect(await sessionOf(t1)).toBeNull();
    expect(await viewerOf(t1)).toEqual(VISITOR);
    expect(await viewerOf(t2)).toEqual(memberViewer(1, A_MAIL));
    expect(await storesOf(1)).toEqual(stores(1, 2));
  });

  it("answers the same when it is repeated", async () => {
    const t1 = await seedUser(member(1, A_MAIL), 1, []);
    await run(t1);
    expect(await run(t1)).toEqual({ kind: "LoggedOut" });
  });
});
