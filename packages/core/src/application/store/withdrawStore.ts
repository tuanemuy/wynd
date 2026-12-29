import type { OwnerActor } from "@repo/core/domain/shared/actor";
import {
  type Forbidden,
  type NotWithdrawable,
  Store,
} from "@repo/core/domain/store/entity";
import type { ServiceArgs } from "../types";
import {
  changeStoreOf,
  type OpenedStore,
  type StaleStore,
} from "./changeStore";

export type WithdrawStoreResult =
  | Readonly<{ kind: "Withdrawn" }>
  | NotWithdrawable
  | Forbidden
  | StaleStore;

/** Takes the page of a store off. */
export async function withdrawStore({
  container: { repositories },
  input: { owner, ...opened },
}: ServiceArgs<
  OpenedStore & Readonly<{ owner: OwnerActor }>
>): Promise<WithdrawStoreResult> {
  const changed = await changeStoreOf(
    { kind: "owner", owner },
    repositories.stores,
    opened,
    (store) => Store.withdraw(store, owner),
  );
  return changed.ok ? { kind: "Withdrawn" } : changed.error;
}
