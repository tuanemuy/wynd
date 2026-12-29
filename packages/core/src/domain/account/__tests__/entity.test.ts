import { UserId } from "@repo/core/domain/shared/id";
import { expect, it } from "vitest";
import { type Member, User, UserSession } from "../entity";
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
