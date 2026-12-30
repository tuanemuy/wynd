import type { AdminActor } from "@repo/core/domain/shared/actor";
import { type NotRejectable, Store } from "@repo/core/domain/store/entity";
import type { ServiceArgs } from "../types";
import { changeStore, type OpenedStore, type StaleStore } from "./changeStore";

export type RejectStoreResult =
  | Readonly<{ kind: "Rejected" }>
  | NotRejectable
  | StaleStore;

export async function rejectStore({
  container: { repositories },
  input: { admin, ...opened },
}: ServiceArgs<
  OpenedStore & Readonly<{ admin: AdminActor }>
>): Promise<RejectStoreResult> {
  const changed = await changeStore(repositories.stores, opened, (store) =>
    Store.reject(store, admin),
  );
  return changed.ok ? { kind: "Rejected" } : changed.error;
}
