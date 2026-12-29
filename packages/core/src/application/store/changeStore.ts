import type { StoreManager } from "@repo/core/domain/shared/actor";
import type {
  NotFound,
  VersionConflict,
} from "@repo/core/domain/shared/errors";
import type { StoreId } from "@repo/core/domain/shared/id";
import {
  type Forbidden,
  type LiveStore,
  Store,
} from "@repo/core/domain/store/entity";
import type { StoreRepository } from "@repo/core/domain/store/ports/storeRepository";
import { err, ok, type Result } from "@repo/core/lib/result";

/** The store that the user looked at, and the version it had then. */
export type OpenedStore = Readonly<{ storeId: StoreId; version: number }>;

export type StaleStore = NotFound | VersionConflict;

const NOT_FOUND = { kind: "NotFound" } as const;

async function findLive(
  stores: Pick<StoreRepository, "findById">,
  storeId: StoreId,
): Promise<LiveStore | null> {
  const store = await stores.findById(storeId);
  return store?.kind === "merged" ? null : store;
}

const unchanged = (
  store: LiveStore,
  { version }: OpenedStore,
): Result<LiveStore, VersionConflict> =>
  store.version === version ? ok(store) : err({ kind: "VersionConflict" });

/** The store, unless it was merged away or changed since the user opened it. */
export async function reopenedStore(
  stores: Pick<StoreRepository, "findById">,
  opened: OpenedStore,
): Promise<Result<LiveStore, StaleStore>> {
  const store = await findLive(stores, opened.storeId);
  return store ? unchanged(store, opened) : err(NOT_FOUND);
}

/**
 * The same, for a user who may have lost the store in the meantime: that they
 * did matters more than the change that took it from them.
 */
export async function reopenedStoreOf(
  manager: StoreManager,
  stores: Pick<StoreRepository, "findById">,
  opened: OpenedStore,
): Promise<Result<LiveStore, StaleStore | Forbidden>> {
  const store = await findLive(stores, opened.storeId);
  if (!store) return err(NOT_FOUND);
  return Store.canManage(store, manager)
    ? unchanged(store, opened)
    : err({ kind: "Forbidden" });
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

type Change<E> = (
  store: LiveStore,
) => Result<LiveStore, E> | Promise<Result<LiveStore, E>>;

async function replaceWith<E, F>(
  stores: StoreRepository,
  store: Result<LiveStore, F>,
  change: Change<E>,
): Promise<Result<LiveStore, E | F | StaleStore>> {
  if (!store.ok) return store;
  const changed = await change(store.value);
  return changed.ok
    ? replaceStore(stores, changed.value, store.value.version)
    : changed;
}

/** Changes a store that the user opened, unless someone else did meanwhile. */
export const changeStore = async <E>(
  stores: StoreRepository,
  opened: OpenedStore,
  change: Change<E>,
): Promise<Result<LiveStore, E | StaleStore>> =>
  replaceWith(stores, await reopenedStore(stores, opened), change);

/** The same, for a user who may have lost the store in the meantime. */
export const changeStoreOf = async <E>(
  manager: StoreManager,
  stores: StoreRepository,
  opened: OpenedStore,
  change: Change<E>,
): Promise<Result<LiveStore, E | StaleStore | Forbidden>> =>
  replaceWith(stores, await reopenedStoreOf(manager, stores, opened), change);
