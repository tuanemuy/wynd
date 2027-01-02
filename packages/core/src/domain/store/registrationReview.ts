import { type LiveStore, Store } from "./entity";
import type { IntakeOrigin } from "./registrationPolicy";
import type { StoreTx } from "./transaction";

export const RegistrationReview = {
  /**
   * Lists a store that awaits confirmation once it meets the registration
   * policy. Call it in the scope of each write that may make a store meet it,
   * with the origin when the write takes something in. Returns the store as
   * stored.
   */
  apply: async (
    { stores, savers }: StoreTx,
    store: LiveStore,
    origin: IntakeOrigin | null,
  ): Promise<LiveStore> => {
    if (store.kind !== "draft" || store.status.kind !== "awaitingConfirmation")
      return store;
    const saverCount = await savers.count(store.id);
    const reviewed = Store.reconsider(store, saverCount, origin);
    if (reviewed === store) return store;
    const saved = await stores.save(reviewed, store.version);
    // The scope read the store, so no one can have changed it.
    if (!saved.ok) throw new Error(`Listing failed: ${saved.error.kind}`);
    return { ...reviewed, version: saved.value.version };
  },
};
