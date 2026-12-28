import type {
  NotFound,
  VersionConflict,
} from "@repo/core/domain/shared/errors";
import type { StoreId } from "@repo/core/domain/shared/id";
import type { Result } from "@repo/core/lib/result";
import type { LiveStore, Store } from "../entity";
import type { LinkKey } from "../valueObject";

export type SaveStoreError =
  | VersionConflict
  | NotFound
  | Readonly<{ kind: "DuplicateId" }>
  /** `storeId` is the store that already holds one of the links. */
  | Readonly<{ kind: "LinkConflict"; storeId: StoreId }>
  /** `storeId` is the store the owner already verified. */
  | Readonly<{ kind: "OwnerConflict"; storeId: StoreId }>;

export interface StoreRepository {
  findById(id: StoreId): Promise<Store | null>;
  findByLinkKey(key: LinkKey): Promise<LiveStore | null>;
  /**
   * Adds the store when `expectedVersion` is `null`, and otherwise replaces the
   * stored one if it still has that version. Returns the store as saved, with
   * its new version; the given `store.version` is ignored.
   *
   * A link key and an owner identity belong to one store at most. An error
   * writes nothing, and `LinkConflict` comes before `OwnerConflict`.
   */
  save(
    store: Store,
    expectedVersion: number | null,
  ): Promise<Result<Store, SaveStoreError>>;
}
