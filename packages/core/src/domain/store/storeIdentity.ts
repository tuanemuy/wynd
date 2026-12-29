import type { LiveStore } from "./entity";
import type { StoreRepository } from "./ports/storeRepository";
import type { PlaceRef, StoreLink } from "./valueObject";

export const StoreIdentity = {
  /** The store that is there already for the links, or else for the place. */
  findExisting: async (
    stores: Pick<StoreRepository, "findByLinkKey" | "findByPlaceRef">,
    links: readonly StoreLink[],
    placeRef: PlaceRef | null,
  ): Promise<LiveStore | null> => {
    for (const { key } of links) {
      const store = await stores.findByLinkKey(key);
      if (store) return store;
    }
    return placeRef && stores.findByPlaceRef(placeRef);
  },
};
