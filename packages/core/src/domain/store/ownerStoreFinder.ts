import type { OwnerActor } from "@repo/core/domain/shared/actor";
import { type DraftStore, type PublishedStore, Store } from "./entity";
import type { StoreRepository } from "./ports/storeRepository";
import { StoreIdentity } from "./storeIdentity";
import { StoreLink } from "./valueObject";

export type OwnerStore =
  | Readonly<{
      /** `notClaimable` is a store that another owner verified. */
      kind: "owned" | "claimable" | "notClaimable";
      store: PublishedStore;
    }>
  | Readonly<{ kind: "unregistered"; store: DraftStore | null }>;

export const OwnerStoreFinder = {
  /** The store the owner verified, or else the one that holds their link. */
  find: async (
    stores: Pick<
      StoreRepository,
      "findByOwner" | "findByLinkKey" | "findByPlaceRef"
    >,
    owner: OwnerActor,
  ): Promise<OwnerStore> => {
    const owned = await stores.findByOwner(owner.identity);
    if (owned) return { kind: "owned", store: owned };
    const link = StoreLink.forOwner(owner);
    const store = await StoreIdentity.findExisting(stores, [link], null);
    if (store?.kind !== "published") return { kind: "unregistered", store };
    return {
      kind: Store.isClaimableBy(store, owner) ? "claimable" : "notClaimable",
      store,
    };
  },
};
