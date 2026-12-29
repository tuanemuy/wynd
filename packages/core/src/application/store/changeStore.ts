import type {
  NotFound,
  VersionConflict,
} from "@repo/core/domain/shared/errors";
import type { StoreId } from "@repo/core/domain/shared/id";
import type { LiveStore } from "@repo/core/domain/store/entity";
import type { StoreRepository } from "@repo/core/domain/store/ports/storeRepository";
import { err, ok, type Result } from "@repo/core/lib/result";

/** The store that the user looked at, and the version it had then. */
export type OpenedStore = Readonly<{ storeId: StoreId; version: number }>;

export type StaleStore = NotFound | VersionConflict;

/** The store, unless it was merged away or changed since the user opened it. */
export async function reopenedStore(
  stores: Pick<StoreRepository, "findById">,
  { storeId, version }: OpenedStore,
): Promise<Result<LiveStore, StaleStore>> {
  const store = await stores.findById(storeId);
  if (!store || store.kind === "merged") return err({ kind: "NotFound" });
  return store.version === version
    ? ok(store)
    : err({ kind: "VersionConflict" });
}

/** For changes that leave alone what is unique among the stores. */
export async function replaceStore(
  stores: Pick<StoreRepository, "save">,
  store: LiveStore,
  version: number,
): Promise<Result<LiveStore, StaleStore>> {
  const saved = await stores.save(store, version);
  if (saved.ok) return ok({ ...store, version: saved.value.version });
  const { error } = saved;
  if (error.kind === "VersionConflict" || error.kind === "NotFound") {
    return err(error);
  }
  throw new Error(`A change of a store failed: ${error.kind}`);
}

/** Changes a store that the user opened, unless someone else did meanwhile. */
export async function changeStore<E>(
  stores: StoreRepository,
  opened: OpenedStore,
  change: (
    store: LiveStore,
  ) => Result<LiveStore, E> | Promise<Result<LiveStore, E>>,
): Promise<Result<LiveStore, E | StaleStore>> {
  const store = await reopenedStore(stores, opened);
  if (!store.ok) return store;
  const changed = await change(store.value);
  return changed.ok
    ? replaceStore(stores, changed.value, opened.version)
    : changed;
}
