import type { OwnerActor } from "@repo/core/domain/shared/actor";
import { type Forbidden, Store } from "@repo/core/domain/store/entity";
import type { ServiceArgs } from "../types";
import {
  changeStoreOf,
  type OpenedStore,
  type StaleStore,
} from "./changeStore";

export type UnverifyStoreResult =
  | Readonly<{ kind: "Released" }>
  | Forbidden
  | StaleStore;

/** Gives the verification of a store up. */
export async function unverifyStore({
  container: { repositories },
  input: { owner, ...opened },
}: ServiceArgs<
  OpenedStore & Readonly<{ owner: OwnerActor }>
>): Promise<UnverifyStoreResult> {
  const changed = await changeStoreOf(
    { kind: "owner", owner },
    repositories.stores,
    opened,
    (store) => Store.release(store, owner),
  );
  return changed.ok ? { kind: "Released" } : changed.error;
}
