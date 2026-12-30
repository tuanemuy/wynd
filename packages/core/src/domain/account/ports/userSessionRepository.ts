import type { UserId } from "@repo/core/domain/shared/id";
import type { UserSession } from "../entity";
import type { TokenHash } from "../valueObject";

/** The caller makes sure that the user of a session exists. */
export interface UserSessionRepository {
  find(tokenHash: TokenHash): Promise<UserSession | null>;
  insert(session: UserSession): Promise<void>;
  /** Succeeds also when there is no such session. */
  delete(tokenHash: TokenHash): Promise<void>;
  /** Returns how many sessions it deleted. */
  deleteByUser(userId: UserId): Promise<number>;
}
