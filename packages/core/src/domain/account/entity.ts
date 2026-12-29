import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { UserId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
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

export const User = {
  createGuest: (id: UserId, now: Instant): Guest => ({
    kind: "guest",
    id,
    createdAt: now,
  }),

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
