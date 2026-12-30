import type { Save } from "@repo/core/domain/bookmark/entity";
import type { UserId } from "@repo/core/domain/shared/id";
import type { LiveStore } from "@repo/core/domain/store/entity";
import type { Repositories } from "../di/types";

/** The saves of a user with their stores, newest first. */
export async function savedStores(
  { saves, stores }: Repositories,
  userId: UserId,
): Promise<readonly Readonly<{ save: Save; store: LiveStore }>[]> {
  const mine = await saves.listByUser(userId);
  const found = await stores.findManyByIds(mine.map((save) => save.storeId));
  const storeOf = new Map(found.map((store) => [store.id, store]));
  return mine.flatMap((save) => {
    const store = storeOf.get(save.storeId);
    // Merged since the saves were read. The save has moved on, too.
    return store && store.kind !== "merged" ? [{ save, store }] : [];
  });
}
