import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { UserId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import { err, ok, type Result } from "@repo/core/lib/result";
import type { Email, TokenHash } from "./valueObject";

export type Guest = Readonly<{ kind: "guest"; id: UserId; createdAt: Instant }>;

export type Member = Readonly<{
  kind: "member";
  id: UserId;
  email: Email;
  /** Operators grant `admin`; no behavior of the app does. */
  role: "member" | "admin";
  createdAt: Instant;
}>;

export type User = Guest | Member;

export type AlreadyMember = Readonly<{ kind: "AlreadyMember" }>;

export const User = {
  createGuest: (id: UserId, now: Instant): Guest => ({
    kind: "guest",
    id,
    createdAt: now,
  }),

  createMember: (id: UserId, email: Email, now: Instant): Member => ({
    kind: "member",
    id,
    email,
    role: "member",
    createdAt: now,
  }),

  /** Keeps the id, so that the records stay with the user. */
  promote: (user: User, email: Email): Result<Member, AlreadyMember> =>
    user.kind === "member"
      ? err({ kind: "AlreadyMember" })
      : ok(User.createMember(user.id, email, user.createdAt)),

  /** The only place that makes an `AdminActor`. */
  adminActor: (user: User): AdminActor | null =>
    user.kind === "member" && user.role === "admin"
      ? ({ userId: user.id } as AdminActor)
      : null,
};

/** Has no end: it lasts until the user logs out. */
export type UserSession = Readonly<{
  tokenHash: TokenHash;
  userId: UserId;
  createdAt: Instant;
}>;

export const UserSession = {
  issue: (tokenHash: TokenHash, userId: UserId, now: Instant): UserSession => ({
    tokenHash,
    userId,
    createdAt: now,
  }),
};

export type LoginLink = Readonly<{
  tokenHash: TokenHash;
  email: Email;
  requestedAt: Instant;
  expiresAt: Instant;
  status: Readonly<{ kind: "pending" } | { kind: "used"; usedAt: Instant }>;
}>;

export type UsedLoginLink = LoginLink &
  Readonly<{ status: Extract<LoginLink["status"], { kind: "used" }> }>;

export type LinkExpired = Readonly<{ kind: "LinkExpired" }>;
export type LinkUsed = Readonly<{ kind: "LinkUsed" }>;

const LINK_MINUTES = 15;

export const LoginLink = {
  issue: (tokenHash: TokenHash, email: Email, now: Instant): LoginLink => ({
    tokenHash,
    email,
    requestedAt: now,
    expiresAt: new Date(now.getTime() + LINK_MINUTES * 60_000),
    status: { kind: "pending" },
  }),

  isExpired: (link: LoginLink, now: Instant): boolean => now >= link.expiresAt,

  use: (
    link: LoginLink,
    now: Instant,
  ): Result<UsedLoginLink, LinkExpired | LinkUsed> => {
    if (link.status.kind === "used") return err({ kind: "LinkUsed" });
    if (LoginLink.isExpired(link, now)) return err({ kind: "LinkExpired" });
    return ok({ ...link, status: { kind: "used", usedAt: now } });
  },
};
