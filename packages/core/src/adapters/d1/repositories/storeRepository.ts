import type { OwnerIdentity } from "@repo/core/domain/shared/actor";
import { StoreId } from "@repo/core/domain/shared/id";
import type { Store } from "@repo/core/domain/store/entity";
import type {
  SaveStoreError,
  StoreRepository,
} from "@repo/core/domain/store/ports/storeRepository";
import type { LinkKey } from "@repo/core/domain/store/valueObject";
import { err, ok, type Result } from "@repo/core/lib/result";
import {
  and,
  asc,
  eq,
  getTableColumns,
  inArray,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { storeLinks, stores } from "../schema";
import type { Scope } from "../scope";
import { toStore, toStoreRow } from "./storeRow";
import { nextVersion } from "./version";

const linkKeysOf = (store: Store): LinkKey[] =>
  store.kind === "merged" ? [] : store.links.map((link) => link.key);

const ownerOf = (store: Store): OwnerIdentity | null =>
  store.kind === "published" ? (store.ownership?.identity ?? null) : null;

export function createStoreRepository(scope: Scope): StoreRepository {
  // Reads the version alone, so that it does not matter what else changed.
  const versionToSave = async (
    id: StoreId,
    expectedVersion: number | null,
  ): Promise<Result<number, SaveStoreError>> => {
    const stored = await scope.read((db) =>
      db
        .select({ version: stores.version })
        .from(stores)
        .where(eq(stores.id, id))
        .get(),
    );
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
      const row = await scope.read((db) =>
        db.select().from(stores).where(eq(stores.id, id)).get(),
      );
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

    save: async (store, expectedVersion) => {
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
      for (const key of keys) scope.put(storeLinks, { key, storeId: store.id });
      scope.put(stores, toStoreRow(saved));
      return ok(saved);
    },
  };
}
