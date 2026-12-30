import type { UserId } from "../id";

/** Implemented by the Account domain. */
export interface UserDirectory {
  exists(userId: UserId): Promise<boolean>;
}
