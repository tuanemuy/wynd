import type { StoreManager } from "@repo/core/domain/shared/actor";
import { type Forbidden, Store } from "@repo/core/domain/store/entity";
import { RegistrationReview } from "@repo/core/domain/store/registrationReview";
import type { StoreTx } from "@repo/core/domain/store/transaction";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";
import {
  changeStoreOf,
  type OpenedStore,
  reopenedStoreOf,
  type StaleStore,
} from "./changeStore";
import {
  resolveFacts,
  type StoreFactsError,
  type StoreFactsInput,
} from "./storeFacts";

export type EditStoreFactsResult =
  | Readonly<{ kind: "Updated" }>
  | Forbidden
  | StoreFactsError
  | StaleStore
  | ConflictResult;

export async function editStoreFacts({
  container: { repositories, unitsOfWork, places },
  input: { manager, storeId, version, name, address, category },
}: ServiceArgs<
  OpenedStore & StoreFactsInput & Readonly<{ manager: StoreManager }>
>): Promise<EditStoreFactsResult> {
  const opened = { storeId, version };
  const store = await reopenedStoreOf(manager, repositories.stores, opened);
  if (!store.ok) return store.error;
  const typed = { name, address, category };
  const facts = await resolveFacts(places, store.value, typed);
  if (!facts.ok) return facts.error;

  return runUnitOfWork<StoreTx, EditStoreFactsResult>(
    unitsOfWork.store,
    async (tx) => {
      const edited = await changeStoreOf(
        manager,
        tx.stores,
        opened,
        (current) => Store.editFacts(current, facts.value, manager),
      );
      if (!edited.ok) return edited.error;
      await RegistrationReview.apply(tx, edited.value, null);
      return { kind: "Updated" };
    },
  );
}
