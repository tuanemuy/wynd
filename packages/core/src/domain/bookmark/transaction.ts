import type { UserDirectory } from "@repo/core/domain/shared/ports/userDirectory";
import type { StoreTx } from "@repo/core/domain/store/transaction";
import type { SaveRepository } from "./ports/saveRepository";

/** Holds what `StoreTx` holds, so the services of Store accept it. */
export type BookmarkTx = StoreTx &
  Readonly<{ saves: SaveRepository; users: UserDirectory }>;
