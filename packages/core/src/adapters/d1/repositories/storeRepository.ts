import type { OwnerIdentity } from "@repo/core/domain/shared/actor";
import type { GeoBounds } from "@repo/core/domain/shared/geo";
import { StoreId } from "@repo/core/domain/shared/id";
import {
  EXPLORABLE_STATUSES,
  type LiveStore,
  type PublishedStore,
  QUEUED_REVIEW,
  QUEUED_STATUSES,
  type Store,
} from "@repo/core/domain/store/entity";
import type {
  SaveStoreError,
  StoreRepository,
} from "@repo/core/domain/store/ports/storeRepository";
import type { ImageKey, LinkKey } from "@repo/core/domain/store/valueObject";
import { err, ok, type Result } from "@repo/core/lib/result";
import { toSearchText } from "@repo/core/lib/searchText";
import {
  and,
  asc,
  between,
  desc,
  eq,
  getTableColumns,
  gt,
  gte,
  inArray,
  isNull,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { distanceFrom } from "../distance";
import { storeLinks, stores } from "../schema";
import type { Scope } from "../scope";
import { searchTermsOf } from "../searchTerms";
import { after, oldestFirst, toPage } from "./cursor";
import { limitWithin } from "./limit";
import { type StoreRow, toStore, toStoreRow } from "./storeRow";
import { nextVersion } from "./version";

const linkKeysOf = (store: Store): LinkKey[] =>
  store.kind === "merged" ? [] : store.links.map((link) => link.key);

const ownerOf = (store: Store): OwnerIdentity | null =>
  store.kind === "published" ? (store.ownership?.identity ?? null) : null;

const inBounds = ({ south, west, north, east }: GeoBounds) =>
  and(
    between(stores.lat, south, north),
    west <= east
      ? between(stores.lng, west, east)
      : or(gte(stores.lng, west), lte(stores.lng, east)),
  );

function toPublishedStore(row: StoreRow): PublishedStore {
  const store = toStore(row);
  if (store.kind !== "published") {
    throw new Error(`The store ${store.id} is not published`);
  }
  return store;
}

function toLiveStore(row: StoreRow): LiveStore {
  const store = toStore(row);
  if (store.kind === "merged")
    throw new Error(`The store ${store.id} is merged`);
  return store;
}

/** Those of the images that a store shows as its icon or its photo. */
export async function readReferencedImages(
  scope: Scope,
  keys: readonly ImageKey[],
): Promise<ReadonlySet<string | null>> {
  const given = sql`(SELECT value FROM json_each(${JSON.stringify(keys)}))`;
  const rows = await scope.read((db) =>
    db
      .select({ iconKey: stores.iconKey, photoKey: stores.photoKey })
      .from(stores)
      .where(
        or(
          sql`${stores.iconKey} IN ${given}`,
          sql`${stores.photoKey} IN ${given}`,
        ),
      ),
  );
  return new Set(rows.flatMap(({ iconKey, photoKey }) => [iconKey, photoKey]));
}

export function createStoreRepository(scope: Scope): StoreRepository {
  // Looks the version up alone, so that it does not matter what else changed.
  const versionToSave = async (
    id: StoreId,
    expectedVersion: number | null,
  ): Promise<Result<number, SaveStoreError>> => {
    const stored = await scope.lookup(stores, { id }, ["version"]);
    if (expectedVersion !== null) return nextVersion(stored, expectedVersion);
    return stored ? err({ kind: "DuplicateId" }) : ok(1);
  };

  /** The links of the store as stored, and the given ones wherever they are. */
  const readLinks = (id: StoreId, keys: readonly LinkKey[]) =>
    scope.read((db) =>
      db
        .select()
        .from(storeLinks)
        .where(
          or(
            eq(storeLinks.storeId, id),
            sql`${storeLinks.key} IN (SELECT value FROM json_each(${JSON.stringify(keys)}))`,
          ),
        )
        .orderBy(asc(storeLinks.key)),
    );

  const findOtherOwnedStore = async (store: Store) => {
    const owner = ownerOf(store);
    if (!owner) return null;
    const holder = await scope.read((db) =>
      db
        .select({ id: stores.id })
        .from(stores)
        .where(
          and(
            eq(stores.ownerProvider, owner.provider),
            eq(stores.ownerAccountId, owner.accountId),
            ne(stores.id, store.id),
          ),
        )
        .get(),
    );
    return holder ? StoreId.create(holder.id) : null;
  };

  return {
    findById: async (id) => {
      const row = await scope.lookup(stores, { id });
      return row ? toStore(row) : null;
    },

    findByLinkKey: async (key) => {
      const row = await scope.read((db) =>
        db
          .select(getTableColumns(stores))
          .from(stores)
          .where(
            inArray(
              stores.id,
              db
                .select({ storeId: storeLinks.storeId })
                .from(storeLinks)
                .where(eq(storeLinks.key, key)),
            ),
          )
          .get(),
      );
      const store = row ? toStore(row) : null;
      return store?.kind === "merged" ? null : store;
    },

    findByPlaceRef: async (ref) => {
      // A merged store has no place, so it is never one of these.
      const row = await scope.read((db) =>
        db
          .select()
          .from(stores)
          .where(eq(stores.placeRef, ref))
          .orderBy(asc(stores.createdAt), asc(stores.id))
          .limit(1)
          .get(),
      );
      const store = row ? toStore(row) : null;
      return store?.kind === "merged" ? null : store;
    },

    findByOwner: async ({ provider, accountId }) => {
      const row = await scope.read((db) =>
        db
          .select()
          .from(stores)
          .where(
            and(
              eq(stores.ownerProvider, provider),
              eq(stores.ownerAccountId, accountId),
            ),
          )
          .get(),
      );
      return row ? toPublishedStore(row) : null;
    },

    listMergedInto: async (id) => {
      const rows = await scope.read((db) =>
        db
          .select({ id: stores.id })
          .from(stores)
          .where(eq(stores.mergedInto, id)),
      );
      return rows.map((row) => StoreId.create(row.id));
    },

    findManyByIds: async (ids) => {
      const rows = await Promise.all(
        ids.map((id) => scope.lookup(stores, { id })),
      );
      return rows.filter((row) => row !== undefined).map(toStore);
    },

    listListedInBounds: async (bounds, center, categories, limit) => {
      const count = limitWithin(limit, 500);
      const rows = await scope.read((db) =>
        db
          .select()
          .from(stores)
          .where(
            and(
              inArray(stores.status, EXPLORABLE_STATUSES),
              inBounds(bounds),
              categories ? inArray(stores.category, categories) : undefined,
            ),
          )
          .orderBy(asc(distanceFrom(stores, center)), asc(stores.id))
          .limit(count + 1),
      );
      return {
        stores: rows.slice(0, count).map(toPublishedStore),
        hasMore: rows.length > count,
      };
    },

    searchListedByName: async (query, near, limit) => {
      const count = limitWithin(limit, 20);
      const whole = toSearchText(query).trim();
      const terms = searchTermsOf(query);
      const { id, searchName, address } = stores;
      // Checked both times: a store can change in between.
      const isExplorable = inArray(stores.status, EXPLORABLE_STATUSES);
      const named = await scope.read((db) => {
        const all = db
          .select({ id, searchName, address })
          .from(stores)
          .where(
            and(
              isExplorable,
              or(
                ...terms.map((term) =>
                  gt(sql`instr(${searchName}, ${term})`, 0),
                ),
              ),
            ),
          )
          .orderBy(
            desc(eq(searchName, whole)),
            desc(sql`instr(${searchName}, ${whole}) = 1`),
            ...(near ? [asc(distanceFrom(stores, near))] : []),
            asc(searchName),
            asc(id),
          );
        return terms.length > 1 ? all : all.limit(count);
      });
      // Addresses are compared here, because the database holds them as written.
      const ids = named
        .filter((row) => {
          const texts = [row.searchName ?? "", toSearchText(row.address ?? "")];
          return terms.every((term) =>
            texts.some((text) => text.includes(term)),
          );
        })
        .slice(0, count)
        .map((row) => row.id);
      const rows = await scope.read((db) =>
        db
          .select()
          .from(stores)
          .where(and(isExplorable, inArray(id, ids))),
      );
      return rows
        .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
        .map(toPublishedStore);
    },

    searchForAdmin: async (query, limit) => {
      const count = limitWithin(limit, 50);
      const text = toSearchText(query);
      const rows = await scope.read((db) =>
        db
          .select()
          .from(stores)
          .where(
            // A merged store has neither a name nor links.
            or(
              gt(sql<number>`instr(${stores.searchName}, ${text})`, 0),
              inArray(
                stores.id,
                db
                  .select({ storeId: storeLinks.storeId })
                  .from(storeLinks)
                  .where(gt(sql<number>`instr(${storeLinks.key}, ${text})`, 0)),
              ),
            ),
          )
          .orderBy(
            asc(isNull(stores.searchName)),
            asc(stores.searchName),
            asc(stores.id),
          )
          .limit(count),
      );
      return rows.map(toLiveStore);
    },

    listReviewQueue: async (cursor, limit) => {
      const count = limitWithin(limit, 100);
      const found = await scope.read((db) =>
        db
          .select()
          .from(stores)
          .where(
            and(
              or(
                inArray(stores.status, QUEUED_STATUSES),
                eq(stores.review, QUEUED_REVIEW),
              ),
              after(stores, cursor),
            ),
          )
          .orderBy(...oldestFirst(stores))
          .limit(count + 1),
      );
      const { rows, nextCursor } = toPage(found, count);
      return { stores: rows.map(toLiveStore), nextCursor };
    },

    isImageReferenced: async (key) =>
      (await readReferencedImages(scope, [key])).has(key),

    // Links and owners are unique among all stores, so they share one turn.
    save: (store, expectedVersion) =>
      scope.inTurn("stores", async () => {
        const version = await versionToSave(store.id, expectedVersion);
        if (!version.ok) return version;

        const keys = linkKeysOf(store);
        const links = await readLinks(store.id, keys);
        const taken = keys
          .map((key) => links.find((link) => link.key === key))
          .find((link) => link !== undefined && link.storeId !== store.id);
        if (taken) {
          return err({
            kind: "LinkConflict",
            storeId: StoreId.create(taken.storeId),
          });
        }
        const ownedStore = await findOtherOwnedStore(store);
        if (ownedStore)
          return err({ kind: "OwnerConflict", storeId: ownedStore });

        const saved = { ...store, version: version.value };
        for (const { key } of links) scope.remove(storeLinks, { key });
        for (const key of keys)
          scope.put(storeLinks, { key, storeId: store.id });
        scope.put(stores, toStoreRow(saved));
        return ok(saved);
      }),
  };
}
