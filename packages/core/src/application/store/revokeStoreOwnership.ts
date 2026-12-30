import type { AdminActor } from "@repo/core/domain/shared/actor";
import { type NotRevocable, Store } from "@repo/core/domain/store/entity";
import type { ServiceArgs } from "../types";
import { changeStore, type OpenedStore, type StaleStore } from "./changeStore";

export type RevokeStoreOwnershipResult =
  | Readonly<{ kind: "Revoked" }>
  | NotRevocable
  | StaleStore;

export async function revokeStoreOwnership({
  container: { repositories },
  input: { admin, ...opened },
}: ServiceArgs<
  OpenedStore & Readonly<{ admin: AdminActor }>
>): Promise<RevokeStoreOwnershipResult> {
  const changed = await changeStore(repositories.stores, opened, (store) =>
    Store.revokeOwnership(store, admin),
  );
  return changed.ok ? { kind: "Revoked" } : changed.error;
}
