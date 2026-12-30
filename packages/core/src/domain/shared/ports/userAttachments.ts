import type { UserId } from "../id";

/** What a user owns in other domains. Implemented by the Bookmark domain. */
export interface UserAttachments {
  moveTo(from: UserId, to: UserId): Promise<void>;
}
