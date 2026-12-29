import type { OwnerActor } from "@repo/core/domain/shared/actor";
import {
  type Forbidden,
  type NotWithdrawn,
  Store,
} from "@repo/core/domain/store/entity";
import type { ServiceArgs } from "../types";
import {
  changeStoreOf,
  type OpenedStore,
  type StaleStore,
} from "./changeStore";

export type RestoreStoreResult =
  | Readonly<{ kind: "Restored" }>
  | NotWithdrawn
  | Forbidden
  | StaleStore;

/** Brings a withdrawn store back as it was. */
export async function restoreStore({
  container: { repositories },
  input: { owner, ...opened },
}: ServiceArgs<
  OpenedStore & Readonly<{ owner: OwnerActor }>
>): Promise<RestoreStoreResult> {
  const changed = await changeStoreOf(
    { kind: "owner", owner },
    repositories.stores,
    opened,
    (store) => Store.restore(store, owner),
  );
  return changed.ok ? { kind: "Restored" } : changed.error;
}
