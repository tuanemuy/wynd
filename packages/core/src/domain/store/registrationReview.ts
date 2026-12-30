import { type LiveStore, Store } from "./entity";
import type { StoreTx } from "./transaction";

export const RegistrationReview = {
  /**
   * Lists a store that awaits confirmation when enough people saved it. Call it
   * in the scope of each write that may make a store meet the policy. Returns
   * the store as stored.
   */
  apply: async (
    { stores, savers }: StoreTx,
    store: LiveStore,
  ): Promise<LiveStore> => {
    if (store.kind !== "draft" || store.status.kind !== "awaitingConfirmation")
      return store;
    const reviewed = Store.reconsider(store, await savers.count(store.id));
    if (reviewed === store) return store;
    const saved = await stores.save(reviewed, store.version);
    // The scope read the store, so no one can have changed it.
    if (!saved.ok) throw new Error(`Listing failed: ${saved.error.kind}`);
    return { ...reviewed, version: saved.value.version };
  },
};
