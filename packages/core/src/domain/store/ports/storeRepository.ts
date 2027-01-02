import type { OwnerIdentity } from "@repo/core/domain/shared/actor";
import type {
  NotFound,
  VersionConflict,
} from "@repo/core/domain/shared/errors";
import type { GeoBounds, GeoPoint } from "@repo/core/domain/shared/geo";
import type { StoreId } from "@repo/core/domain/shared/id";
import type { Result } from "@repo/core/lib/result";
import type { LiveStore, PublishedStore, Store } from "../entity";
import type { Category, ImageKey, LinkKey, PlaceRef } from "../valueObject";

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
   * In any state but merged. The oldest one when there are several, then the
   * first by id.
   */
  findByPlaceRef(ref: PlaceRef): Promise<LiveStore | null>;
  findByOwner(owner: OwnerIdentity): Promise<PublishedStore | null>;
  /** The merged stores that point to the store, in no promised order. */
  listMergedInto(id: StoreId): Promise<readonly StoreId[]>;
  /** Those that exist, in the order of `ids`. */
  findManyByIds(ids: readonly StoreId[]): Promise<readonly Store[]>;
  /**
   * The stores of `Store.isExplorable` in the bounds or on their edge, nearest
   * to `center` first, then by id. `categories` of `null` stands for all of
   * them. `limit` is 1 to 500.
   */
  listListedInBounds(
    bounds: GeoBounds,
    center: GeoPoint,
    categories: readonly Category[] | null,
    limit: number,
  ): Promise<Readonly<{ stores: readonly PublishedStore[]; hasMore: boolean }>>;
  /**
   * The stores of `Store.isExplorable` whose name or address contains every
   * part of the query between spaces, and whose name contains one at least,
   * whatever its width, letter case or kana, with ヶ and ケ the same. A part does not start within the
   * name of a prefecture, a district or a municipality of an address. The fifth
   * part is all that is left. The name that is the query comes first, then the
   * names that start with it. Each part is in the order of the distance from
   * `near`, if given, then of the name, then of the id. `limit` is 1 to 20.
   */
  searchListedByName(
    query: string,
    near: GeoPoint | null,
    limit: number,
  ): Promise<readonly PublishedStore[]>;
  /**
   * The stores in any state but merged whose name, compared as in
   * `searchListedByName`, or one of whose link keys contains the query. In the
   * order of the name, then of the id, those without a name last. `limit` is 1
   * to 50.
   */
  searchForAdmin(query: string, limit: number): Promise<readonly LiveStore[]>;
  /**
   * The stores of `Store.isInReviewQueue`, oldest first, then by id. `limit` is
   * 1 to 100. `nextCursor` reads on after the last store, whatever became of
   * it, and is `null` when there are no more.
   */
  listReviewQueue(
    cursor: string | null,
    limit: number,
  ): Promise<
    Readonly<{ stores: readonly LiveStore[]; nextCursor: string | null }>
  >;
  /** Whether a store shows the image as its icon or its photo. */
  isImageReferenced(key: ImageKey): Promise<boolean>;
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
