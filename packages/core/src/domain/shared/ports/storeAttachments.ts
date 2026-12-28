import type { StoreId } from "../id";

/** What users attached to a store. Implemented by the Bookmark domain. */
export interface StoreAttachments {
  moveTo(source: StoreId, target: StoreId): Promise<void>;
}
