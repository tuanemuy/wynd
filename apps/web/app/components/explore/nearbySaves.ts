import type {
  FindStoresNearbyResult,
  NearbyStore,
} from "@repo/core/application/store/findStoresNearby";
import { createContext, use } from "react";
import type { WithPublicIcon } from "@/presentation/publicIcon";

/** The stores of a range, with which of them the user has saved. */
export type NearbyStores = Omit<FindStoresNearbyResult, "stores"> &
  Readonly<{
    stores: readonly WithPublicIcon<NearbyStore>[];
    savedIds: readonly string[];
  }>;

/** What the nearby screen does with saves, for the cards inside it. */
export const NearbySavesContext = createContext<Readonly<{
  /** The stores that are being saved. */
  adding: readonly string[];
  onSave: (storeId: string) => void;
  /** The store is saved already. */
  onSaved: () => void;
}> | null>(null);

/** Returns what the card of a store shows and does about its save. */
export function useNearbySaves(savedIds: readonly string[]) {
  const context = use(NearbySavesContext);
  if (!context) throw new Error("There is no nearby screen around this card");
  const { adding, onSave, onSaved } = context;
  return (storeId: string) => {
    const busy = adding.includes(storeId);
    const saved = busy || savedIds.includes(storeId);
    return {
      saved,
      busy,
      onSelect: () => {
        if (busy) return;
        if (saved) onSaved();
        else onSave(storeId);
      },
    };
  };
}
