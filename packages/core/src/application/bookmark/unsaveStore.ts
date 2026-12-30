import type { BookmarkTx } from "@repo/core/domain/bookmark/transaction";
import type { StoreId, UserId } from "@repo/core/domain/shared/id";
import { StoreLocator } from "@repo/core/domain/store/storeLocator";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";

export type UnsaveStoreResult =
  | Readonly<{ kind: "Unsaved" }>
  | Readonly<{ kind: "NotSaved" }>
  | ConflictResult;

export async function unsaveStore({
  container: { unitsOfWork },
  input: { userId, storeId },
}: ServiceArgs<{
  userId: UserId;
  storeId: StoreId;
}>): Promise<UnsaveStoreResult> {
  return runUnitOfWork<BookmarkTx, UnsaveStoreResult>(
    unitsOfWork.bookmark,
    async ({ stores, saves }) => {
      const located = await StoreLocator.current(stores, storeId);
      if (located.kind === "notFound") return { kind: "NotSaved" };
      const deleted = await saves.delete(userId, located.store.id);
      return { kind: deleted ? "Unsaved" : "NotSaved" };
    },
  );
}
