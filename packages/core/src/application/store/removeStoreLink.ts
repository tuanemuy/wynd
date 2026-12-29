import type { AdminActor } from "@repo/core/domain/shared/actor";
import { type NotRemovable, Store } from "@repo/core/domain/store/entity";
import type { LinkKey } from "@repo/core/domain/store/valueObject";
import type { ServiceArgs } from "../types";
import { changeStore, type OpenedStore, type StaleStore } from "./changeStore";

export type RemoveStoreLinkResult =
  | Readonly<{ kind: "Removed" }>
  | NotRemovable
  | StaleStore;

export async function removeStoreLink({
  container: { repositories },
  input: { admin, key, ...opened },
}: ServiceArgs<
  OpenedStore & Readonly<{ admin: AdminActor; key: LinkKey }>
>): Promise<RemoveStoreLinkResult> {
  const changed = await changeStore(repositories.stores, opened, (store) =>
    Store.removeLink(store, key, admin),
  );
  return changed.ok ? { kind: "Removed" } : changed.error;
}
