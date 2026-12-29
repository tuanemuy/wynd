import type { StoreManager } from "@repo/core/domain/shared/actor";
import {
  type Forbidden,
  type NotReopenable,
  Store,
} from "@repo/core/domain/store/entity";
import type { ServiceArgs } from "../types";
import {
  changeStoreOf,
  type OpenedStore,
  type StaleStore,
} from "./changeStore";

export type ReopenStoreResult =
  | Readonly<{ kind: "Reopened" }>
  | NotReopenable
  | Forbidden
  | StaleStore;

export async function reopenStore({
  container: { repositories },
  input: { manager, ...opened },
}: ServiceArgs<
  OpenedStore & Readonly<{ manager: StoreManager }>
>): Promise<ReopenStoreResult> {
  const changed = await changeStoreOf(
    manager,
    repositories.stores,
    opened,
    (store) => Store.reopen(store, manager),
  );
  return changed.ok ? { kind: "Reopened" } : changed.error;
}
