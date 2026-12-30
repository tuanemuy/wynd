import type { AdminActor } from "@repo/core/domain/shared/actor";
import {
  type NotAwaitingReview,
  type PublishedStore,
  Store,
} from "@repo/core/domain/store/entity";
import { ok, type Result } from "@repo/core/lib/result";
import type { ServiceArgs } from "../types";
import { changeStore, type OpenedStore, type StaleStore } from "./changeStore";
import {
  resolveFacts,
  type StoreFactsError,
  type StoreFactsInput,
} from "./storeFacts";

export type MarkStoreReviewedResult =
  | Readonly<{ kind: "Reviewed" }>
  | NotAwaitingReview
  | StoreFactsError
  | StaleStore;

export async function markStoreReviewed({
  container: { repositories, places },
  input: { facts, storeId, version },
}: ServiceArgs<
  OpenedStore &
    Readonly<{
      admin: AdminActor;
      /** Corrects the store as well. `null` leaves it as it is. */
      facts: StoreFactsInput | null;
    }>
>): Promise<MarkStoreReviewedResult> {
  const changed = await changeStore(
    repositories.stores,
    { storeId, version },
    async (
      store,
    ): Promise<Result<PublishedStore, NotAwaitingReview | StoreFactsError>> => {
      const resolved = facts
        ? await resolveFacts(places, store, facts)
        : ok(null);
      if (!resolved.ok) return resolved;
      return Store.markReviewed(store, resolved.value);
    },
  );
  return changed.ok ? { kind: "Reviewed" } : changed.error;
}
