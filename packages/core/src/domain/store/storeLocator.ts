import type { StoreId } from "@repo/core/domain/shared/id";
import type { LiveStore } from "./entity";
import type { StoreRepository } from "./ports/storeRepository";

export type LocatedStore =
  | Readonly<{ kind: "found"; store: LiveStore; redirected: boolean }>
  | Readonly<{ kind: "notFound" }>;

export const StoreLocator = {
  /** Follows a merged store to the one it was merged into. */
  current: async (
    stores: Pick<StoreRepository, "findById">,
    id: StoreId,
  ): Promise<LocatedStore> => {
    const store = await stores.findById(id);
    if (!store) return { kind: "notFound" };
    if (store.kind !== "merged") {
      return { kind: "found", store, redirected: false };
    }
    const target = await stores.findById(store.mergedInto);
    return target && target.kind !== "merged"
      ? { kind: "found", store: target, redirected: true }
      : { kind: "notFound" };
  },
};
