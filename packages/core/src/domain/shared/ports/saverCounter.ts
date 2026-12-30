import type { StoreId } from "../id";

/** Implemented by the Bookmark domain. */
export interface SaverCounter {
  /** The number of users who saved the store. */
  count(storeId: StoreId): Promise<number>;
}
