import type { OwnerActor } from "@repo/core/domain/shared/actor";
import type { StoreId } from "@repo/core/domain/shared/id";
import { Store } from "@repo/core/domain/store/entity";
import { OwnerStoreFinder } from "@repo/core/domain/store/ownerStoreFinder";
import type { StoreTx } from "@repo/core/domain/store/transaction";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";

export type VerifyOwnerStoreResult =
  | Readonly<{ kind: "Verified" | "NotClaimable"; storeId: StoreId }>
  | Readonly<{ kind: "Unregistered" }>
  | ConflictResult;

/** Verifies the store of the owner, once it has a page. */
export async function verifyOwnerStore({
  container: { unitsOfWork },
  input: { owner },
}: ServiceArgs<{ owner: OwnerActor }>): Promise<VerifyOwnerStoreResult> {
  return runUnitOfWork<StoreTx, VerifyOwnerStoreResult>(
    unitsOfWork.store,
    async ({ stores }) => {
      const found = await OwnerStoreFinder.find(stores, owner);
      if (found.kind === "unregistered") return { kind: "Unregistered" };
      const { store } = found;
      const storeId = store.id;
      if (found.kind === "owned") return { kind: "Verified", storeId };
      const verified = Store.verify(store, owner);
      if (!verified.ok) return { kind: "NotClaimable", storeId };
      const saved = await stores.save(verified.value, store.version);
      if (!saved.ok) throw new Error(`Verifying failed: ${saved.error.kind}`);
      return { kind: "Verified", storeId };
    },
  );
}
