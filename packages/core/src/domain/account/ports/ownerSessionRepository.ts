import type { Instant } from "@repo/core/domain/shared/instant";
import type { OwnerSession } from "../entity";
import type { TokenHash } from "../valueObject";

export interface OwnerSessionRepository {
  /** Also returns a session that expired. */
  find(tokenHash: TokenHash): Promise<OwnerSession | null>;
  insert(session: OwnerSession): Promise<void>;
  /**
   * Deletes up to `limit` (1 to 1000) sessions that are no longer active, and
   * returns how many it deleted.
   */
  deleteExpired(now: Instant, limit: number): Promise<number>;
}
