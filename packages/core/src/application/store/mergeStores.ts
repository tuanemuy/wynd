import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { StoreId } from "@repo/core/domain/shared/id";
import {
  type LiveStore,
  type NotMergeable,
  Store,
} from "@repo/core/domain/store/entity";
import { RegistrationReview } from "@repo/core/domain/store/registrationReview";
import type { StoreMergeTx } from "@repo/core/domain/store/transaction";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";
import { reopenedStore, type StaleStore } from "./changeStore";

export type MergeStoresResult =
  | Readonly<{ kind: "Merged" }>
  | NotMergeable
  | Readonly<{ kind: "TargetNotFound" }>
  | StaleStore
  | ConflictResult;

/** Saves over a store that this scope read, so no one can have changed it. */
async function saveInScope<T extends Store>(
  { stores }: StoreMergeTx,
  store: T,
): Promise<T> {
  const saved = await stores.save(store, store.version);
  if (!saved.ok) throw new Error(`Merging failed: ${saved.error.kind}`);
  return { ...store, version: saved.value.version };
}

/** Turns a duplicate into a pointer to the store that stays. */
export async function mergeStores({
  container: { unitsOfWork },
  input: { sourceId, sourceVersion, targetId, targetVersion },
}: ServiceArgs<{
  admin: AdminActor;
  /** The duplicate. */
  sourceId: StoreId;
  sourceVersion: number;
  targetId: StoreId;
  targetVersion: number;
}>): Promise<MergeStoresResult> {
  return runUnitOfWork<StoreMergeTx, MergeStoresResult>(
    unitsOfWork.storeMerge,
    async (tx) => {
      const source = await reopenedStore(tx.stores, {
        storeId: sourceId,
        version: sourceVersion,
      });
      if (!source.ok) return source.error;
      const target = await reopenedStore(tx.stores, {
        storeId: targetId,
        version: targetVersion,
      });
      if (!target.ok) {
        return target.error.kind === "NotFound"
          ? { kind: "TargetNotFound" }
          : target.error;
      }
      const merged = Store.mergeInto(source.value, target.value);
      if (!merged.ok) return merged.error;

      // The duplicate gives its links up before the other store takes them.
      await saveInScope(tx, merged.value.source);
      const kept: LiveStore = await saveInScope(tx, merged.value.target);
      for (const id of await tx.stores.listMergedInto(sourceId)) {
        const pointer = await tx.stores.findById(id);
        if (pointer?.kind !== "merged") {
          throw new Error(`The store ${id} is not merged`);
        }
        await saveInScope(tx, Store.redirect(pointer, targetId));
      }
      await tx.attachments.moveTo(sourceId, targetId);
      await RegistrationReview.apply(tx, kept, null);
      return { kind: "Merged" };
    },
  );
}
