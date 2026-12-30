import { Save } from "@repo/core/domain/bookmark/entity";
import { SaveRecorder } from "@repo/core/domain/bookmark/saveRecorder";
import type { BookmarkTx } from "@repo/core/domain/bookmark/transaction";
import { VisitId } from "@repo/core/domain/bookmark/valueObject";
import type { StoreId, UserId } from "@repo/core/domain/shared/id";
import { StoreLocator } from "@repo/core/domain/store/storeLocator";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";

export type RecordVisitResult =
  /** `newlySaved` tells that the visit also saved the store. */
  | Readonly<{ kind: "Visited"; visitId: VisitId; newlySaved: boolean }>
  | Readonly<{ kind: "NotSavable" }>
  | Readonly<{ kind: "NotFound" }>
  | Readonly<{ kind: "UnknownUser" }>
  | ConflictResult;

export async function recordVisit({
  container: { unitsOfWork, clock, idGenerator },
  input: { userId, storeId },
}: ServiceArgs<{
  userId: UserId;
  storeId: StoreId;
}>): Promise<RecordVisitResult> {
  const now = clock.now();
  const visitId = VisitId.create(idGenerator.newId());
  return runUnitOfWork<BookmarkTx, RecordVisitResult>(
    unitsOfWork.bookmark,
    async (tx, rollBack) => {
      const located = await StoreLocator.current(tx.stores, storeId);
      if (located.kind === "notFound") return { kind: "NotFound" };
      const { store } = located;

      const saved = await tx.saves.find(userId, store.id);
      const visited = Save.recordVisit(
        saved ?? Save.create(userId, store.id, now),
        visitId,
        now,
      );
      const written = saved
        ? await tx.saves.update(visited)
        : await SaveRecorder.add(tx, visited, store);
      if (written.ok) return { kind: "Visited", visitId, newlySaved: !saved };
      const { kind } = written.error;
      if (kind === "NotSaved" || kind === "AlreadySaved") {
        throw new Error(`${kind} contradicts the save read in this scope`);
      }
      return rollBack({ kind });
    },
  );
}
