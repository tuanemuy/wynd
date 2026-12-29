import type { StoreId, UserId } from "@repo/core/domain/shared/id";
import type { Result } from "@repo/core/lib/result";
import type { Save } from "../entity";
import type { SaveCounts } from "../valueObject";

export type AlreadySaved = Readonly<{ kind: "AlreadySaved" }>;
export type NotSaved = Readonly<{ kind: "NotSaved" }>;

/** The caller makes sure that the user and the store of a save exist. */
export interface SaveRepository {
  find(userId: UserId, storeId: StoreId): Promise<Save | null>;
  /** Newest `savedAt` first, then by `storeId`. */
  listByUser(userId: UserId): Promise<Save[]>;
  /** In no promised order. */
  listByStore(storeId: StoreId): Promise<Save[]>;
  countByStore(storeId: StoreId): Promise<SaveCounts>;
  insert(save: Save): Promise<Result<void, AlreadySaved>>;
  /**
   * Has no optimistic lock: to change a save you read, call `find` and `update`
   * in one unit of work.
   */
  update(save: Save): Promise<Result<void, NotSaved>>;
  /** Returns whether there was a save to delete. */
  delete(userId: UserId, storeId: StoreId): Promise<boolean>;
}
