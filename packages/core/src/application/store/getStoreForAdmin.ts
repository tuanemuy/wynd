import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { StoreId } from "@repo/core/domain/shared/id";
import { StoreLocator } from "@repo/core/domain/store/storeLocator";
import type { ServiceArgs } from "../types";
import { type AdminStoreView, toAdminView } from "./adminStoreView";

export type GetStoreForAdminResult =
  | Readonly<{ kind: "Found"; store: AdminStoreView }>
  /** The store was merged into another one. */
  | Readonly<{ kind: "Redirect"; storeId: StoreId }>
  | Readonly<{ kind: "NotFound" }>;

export async function getStoreForAdmin({
  container: { repositories, images },
  input: { storeId },
}: ServiceArgs<{
  admin: AdminActor;
  storeId: StoreId;
}>): Promise<GetStoreForAdminResult> {
  const located = await StoreLocator.current(repositories.stores, storeId);
  if (located.kind === "notFound") return { kind: "NotFound" };
  return located.redirected
    ? { kind: "Redirect", storeId: located.store.id }
    : { kind: "Found", store: toAdminView(located.store, images) };
}
