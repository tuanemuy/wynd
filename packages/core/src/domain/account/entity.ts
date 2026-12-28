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

export type LoginLink = Readonly<{
  tokenHash: TokenHash;
  email: Email;
  requestedAt: Instant;
  expiresAt: Instant;
  status: Readonly<{ kind: "pending" } | { kind: "used"; usedAt: Instant }>;
}>;

export type UsedLoginLink = LoginLink &
  Readonly<{ status: Extract<LoginLink["status"], { kind: "used" }> }>;
