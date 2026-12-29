import type { NotFound } from "@repo/core/domain/shared/errors";
import type { UserId } from "@repo/core/domain/shared/id";
import type { Result } from "@repo/core/lib/result";
import type { User } from "../entity";
import type { Email } from "../valueObject";

export type EmailConflict = Readonly<{ kind: "EmailConflict" }>;
export type DuplicateId = Readonly<{ kind: "DuplicateId" }>;

export interface UserRepository {
  findById(id: UserId): Promise<User | null>;
  findByEmail(email: Email): Promise<User | null>;
  /**
   * An email belongs to one user at most. `DuplicateId` comes before
   * `EmailConflict`.
   */
  insert(user: User): Promise<Result<void, EmailConflict | DuplicateId>>;
  /**
   * Replaces the user with the same id. `NotFound` comes before `EmailConflict`.
   * Has no optimistic lock.
   */
  update(user: User): Promise<Result<void, EmailConflict | NotFound>>;
  /**
   * Returns whether there was a user to delete. The caller deletes or moves
   * what the user owns first.
   */
  delete(id: UserId): Promise<boolean>;
}
