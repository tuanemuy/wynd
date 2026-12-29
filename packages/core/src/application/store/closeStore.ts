import type { StoreManager } from "@repo/core/domain/shared/actor";
import {
  type Forbidden,
  type NotClosable,
  Store,
} from "@repo/core/domain/store/entity";
import type { ServiceArgs } from "../types";
import {
  changeStoreOf,
  type OpenedStore,
  type StaleStore,
} from "./changeStore";

export type CloseStoreResult =
  | Readonly<{ kind: "Closed" }>
  | NotClosable
  | Forbidden
  | StaleStore;

export async function closeStore({
  container: { repositories },
  input: { manager, ...opened },
}: ServiceArgs<
  OpenedStore & Readonly<{ manager: StoreManager }>
>): Promise<CloseStoreResult> {
  const changed = await changeStoreOf(
    manager,
    repositories.stores,
    opened,
    (store) => Store.close(store, manager),
  );
  return changed.ok ? { kind: "Closed" } : changed.error;
}
