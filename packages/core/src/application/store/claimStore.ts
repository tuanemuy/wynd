import type { OwnerActor } from "@repo/core/domain/shared/actor";
import { StoreId } from "@repo/core/domain/shared/id";
import { Store } from "@repo/core/domain/store/entity";
import { OwnerStoreFinder } from "@repo/core/domain/store/ownerStoreFinder";
import { StoreIntake } from "@repo/core/domain/store/storeIntake";
import type { StoreTx } from "@repo/core/domain/store/transaction";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";
import {
  resolveFacts,
  type StoreFactsError,
  type StoreFactsInput,
} from "./storeFacts";

export type ClaimStoreResult =
  | Readonly<{
      /** `AlreadyPublished` is a store with a page that is not theirs yet. */
      kind: "Registered" | "AlreadyOwned" | "AlreadyPublished";
      storeId: StoreId;
    }>
  | StoreFactsError
  | ConflictResult;

/** Registers the store of an owner and verifies it at once. */
export async function claimStore({
  container: { unitsOfWork, profiles, places, images, clock, idGenerator },
  input: { owner, ...typed },
}: ServiceArgs<
  StoreFactsInput & Readonly<{ owner: OwnerActor }>
>): Promise<ClaimStoreResult> {
  const facts = await resolveFacts(places, null, typed);
  if (!facts.ok) return facts.error;
  const sources = { profiles, places, images };
  const base = await StoreIntake.prefillForOwner(sources, owner);
  const made = { id: StoreId.create(idGenerator.newId()), now: clock.now() };

  return runUnitOfWork<StoreTx, ClaimStoreResult>(
    unitsOfWork.store,
    async ({ stores }) => {
      const found = await OwnerStoreFinder.find(stores, owner);
      if (found.kind !== "unregistered") {
        const kind =
          found.kind === "owned" ? "AlreadyOwned" : "AlreadyPublished";
        return { kind, storeId: found.store.id };
      }
      const claimed = Store.claim(found.store, owner, made, base, facts.value);
      const version = found.store?.version ?? null;
      const saved = await stores.save(claimed, version);
      if (!saved.ok) throw new Error(`Claiming failed: ${saved.error.kind}`);
      return { kind: "Registered", storeId: claimed.id };
    },
  );
}
