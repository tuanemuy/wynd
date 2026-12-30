import { Save } from "@repo/core/domain/bookmark/entity";
import { SaveRecorder } from "@repo/core/domain/bookmark/saveRecorder";
import type { BookmarkTx } from "@repo/core/domain/bookmark/transaction";
import type { StoreId, UserId } from "@repo/core/domain/shared/id";
import { StoreLocator } from "@repo/core/domain/store/storeLocator";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";

export type SaveStoreResult =
  /** `storeId` is the store that a merged one leads to. */
  | Readonly<{ kind: "Saved"; storeId: StoreId }>
  | Readonly<{ kind: "AlreadySaved" }>
  | Readonly<{ kind: "NotSavable" }>
  | Readonly<{ kind: "NotFound" }>
  | Readonly<{ kind: "UnknownUser" }>
  | ConflictResult;

export async function saveStore({
  container: { unitsOfWork, clock },
  input: { userId, storeId },
}: ServiceArgs<{
  userId: UserId;
  storeId: StoreId;
}>): Promise<SaveStoreResult> {
  const now = clock.now();
  return runUnitOfWork<BookmarkTx, SaveStoreResult>(
    unitsOfWork.bookmark,
    async (tx, rollBack) => {
      const located = await StoreLocator.current(tx.stores, storeId);
      if (located.kind === "notFound") return { kind: "NotFound" };
      const { store } = located;
      const save = Save.create(userId, store.id, now);
      const added = await SaveRecorder.add(tx, save, store);
      return added.ok
        ? { kind: "Saved", storeId: store.id }
        : rollBack(added.error);
    },
  );
}
