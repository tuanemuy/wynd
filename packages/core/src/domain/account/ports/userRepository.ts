import type { UserId } from "@repo/core/domain/shared/id";
import type { Result } from "@repo/core/lib/result";
import type { User } from "../entity";

export type EmailConflict = Readonly<{ kind: "EmailConflict" }>;
export type DuplicateId = Readonly<{ kind: "DuplicateId" }>;

export interface UserRepository {
  findById(id: UserId): Promise<User | null>;
  /**
   * An email belongs to one user at most. `DuplicateId` comes before
   * `EmailConflict`.
   */
  insert(user: User): Promise<Result<void, EmailConflict | DuplicateId>>;
  /**
   * Returns whether there was a user to delete. The caller deletes or moves
   * what the user owns first.
   */
  delete(id: UserId): Promise<boolean>;
}
