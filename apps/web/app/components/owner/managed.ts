import type { PreviewedStore } from "@/components/store/SharePreview";
import type { OwnedStore } from "./action";

/** The store of an owner. It has a page, so that nothing of it is missing. */
export type ManagedStoreView = OwnedStore &
  PreviewedStore &
  Readonly<{ state: "listed" | "closed" | "withdrawn" }>;

const isManaged = (store: OwnedStore): store is ManagedStoreView =>
  store.name !== null &&
  store.address !== null &&
  store.location !== null &&
  (store.state === "listed" ||
    store.state === "closed" ||
    store.state === "withdrawn");

export function toManaged(store: OwnedStore): ManagedStoreView {
  if (!isManaged(store)) throw new Error("A draft has no owner");
  return store;
}
