import { UserId } from "@repo/core/domain/shared/id";
import { expect, it } from "vitest";
import { LoginLink, type Member, User, UserSession } from "../entity";
import { LoginResolution } from "../loginResolution";
import { Email, type TokenHash } from "../valueObject";

const id = UserId.create("u1");
const now = new Date(0);
const parsed = Email.parse("a@example.com");
if (!parsed.ok) throw new Error("Expected an email");
const member: Member = {
  kind: "member",
  id,
  email: parsed.value,
  role: "member",
  createdAt: now,
};

it("creates a guest without an email", () => {
  expect(User.createGuest(id, now)).toEqual({
    kind: "guest",
    id,
    createdAt: now,
  });
});

it("makes an admin actor of an admin only", () => {
  expect(User.adminActor({ ...member, role: "admin" })).toEqual({ userId: id });
  expect(User.adminActor(member)).toBeNull();
  expect(User.adminActor(User.createGuest(id, now))).toBeNull();
});

it("issues a session", () => {
  const tokenHash = "h" as TokenHash;
  expect(UserSession.issue(tokenHash, id, now)).toEqual({
    tokenHash,
    userId: id,
    createdAt: now,
  });
});

it("makes an account that is no admin", () => {
  expect(User.createMember(id, parsed.value, now)).toEqual(member);
});

it("turns a guest into an account with the same id and age", () => {
  const guest = User.createGuest(id, now);
  expect(User.promote(guest, parsed.value)).toEqual({
    ok: true,
    value: member,
  });
  expect(User.promote(member, parsed.value)).toEqual({
    ok: false,
    error: { kind: "AlreadyMember" },
  });
});

const issued = LoginLink.issue("h" as TokenHash, parsed.value, now);
const minutes = (count: number) => new Date(count * 60_000);
const LAST_MOMENT = new Date(minutes(15).getTime() - 1);

it("issues a login link for 15 minutes", () => {
  expect(issued).toEqual({
    tokenHash: "h",
    email: "a@example.com",
    requestedAt: now,
    expiresAt: minutes(15),
    status: { kind: "pending" },
  });
  expect(LoginLink.isExpired(issued, LAST_MOMENT)).toBe(false);
  expect(LoginLink.isExpired(issued, minutes(15))).toBe(true);
});

it("uses a login link once, before it expires", () => {
  const used = LoginLink.use(issued, LAST_MOMENT);
  expect(used).toEqual({
    ok: true,
    value: { ...issued, status: { kind: "used", usedAt: LAST_MOMENT } },
  });
  if (!used.ok) return;
  const failure = (kind: string) => ({ ok: false, error: { kind } });
  expect(LoginLink.use(issued, minutes(15))).toEqual(failure("LinkExpired"));
  expect(LoginLink.use(used.value, now)).toEqual(failure("LinkUsed"));
  // Having been used tells more than its age.
  expect(LoginLink.use(used.value, minutes(20))).toEqual(failure("LinkUsed"));
});

it("decides who a login link logs in", () => {
  const guest = User.createGuest(UserId.create("u2"), now);
  const other = { ...member, id: UserId.create("u3") };
  const { decide } = LoginResolution;
  expect(decide(null, guest)).toEqual({ kind: "promoteGuest", guest });
  expect(decide(null, null)).toEqual({ kind: "createMember" });
  expect(decide(null, other)).toEqual({ kind: "createMember" });
  expect(decide(member, guest)).toEqual({
    kind: "mergeGuest",
    guest,
    account: member,
  });
  expect(decide(member, null)).toEqual({ kind: "switch", account: member });
  expect(decide(member, other)).toEqual({ kind: "switch", account: member });
});
