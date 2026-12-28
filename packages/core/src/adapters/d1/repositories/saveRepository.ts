import type { Save, Visit } from "@repo/core/domain/bookmark/entity";
import type { SaveRepository } from "@repo/core/domain/bookmark/ports/saveRepository";
import { Memo, VisitId } from "@repo/core/domain/bookmark/valueObject";
import { StoreId, UserId } from "@repo/core/domain/shared/id";
import { err, ok } from "@repo/core/lib/result";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { saves } from "../schema";
import type { Scope } from "../scope";
import { rehydrate, valid } from "./rehydrate";

type SaveRow = typeof saves.$inferSelect;

const visitsSchema = z.array(z.object({ id: z.string(), visitedAt: z.int() }));

const visitsToJson = (visits: readonly Visit[]) =>
  visits.map(({ id, visitedAt }) => ({ id, visitedAt: visitedAt.getTime() }));

function toSave(row: SaveRow): Save {
  return rehydrate(`save of ${row.storeId}`, () => ({
    userId: UserId.create(row.userId),
    storeId: StoreId.create(row.storeId),
    savedAt: row.savedAt,
    visits: visitsSchema.parse(row.visits).map(({ id, visitedAt }) => ({
      id: VisitId.create(id),
      visitedAt: new Date(visitedAt),
    })),
    memo: row.memo === null ? null : valid(Memo.parse(row.memo)),
  }));
}

export function createSaveRepository(scope: Scope): SaveRepository {
  const at = (userId: UserId, storeId: StoreId) =>
    and(eq(saves.userId, userId), eq(saves.storeId, storeId));

  // Reads the key alone, so that writes of the same save do not contend.
  const isStored = async (userId: UserId, storeId: StoreId) => {
    const row = await scope.read((db) =>
      db
        .select({ storeId: saves.storeId })
        .from(saves)
        .where(at(userId, storeId))
        .get(),
    );
    return row !== undefined;
  };

  const put = (save: Save) =>
    scope.put(saves, { ...save, visits: visitsToJson(save.visits) });

  return {
    find: async (userId, storeId) => {
      const row = await scope.read((db) =>
        db.select().from(saves).where(at(userId, storeId)).get(),
      );
      return row ? toSave(row) : null;
    },

    listByUser: async (userId) => {
      const rows = await scope.read((db) =>
        db
          .select()
          .from(saves)
          .where(eq(saves.userId, userId))
          .orderBy(desc(saves.savedAt), asc(saves.storeId)),
      );
      return rows.map(toSave);
    },

    countByStore: async (storeId) => {
      const counts = await scope.read((db) =>
        db
          .select({
            saved: sql<number>`count(*)`,
            visited: sql<number>`count(*) FILTER (WHERE json_array_length(${saves.visits}) > 0)`,
          })
          .from(saves)
          .where(eq(saves.storeId, storeId))
          .get(),
      );
      return counts ?? { saved: 0, visited: 0 };
    },

    insert: async (save) => {
      if (await isStored(save.userId, save.storeId)) {
        return err({ kind: "AlreadySaved" });
      }
      put(save);
      return ok();
    },

    update: async (save) => {
      if (!(await isStored(save.userId, save.storeId))) {
        return err({ kind: "NotSaved" });
      }
      put(save);
      return ok();
    },

    delete: async (userId, storeId) => {
      if (!(await isStored(userId, storeId))) return false;
      scope.remove(saves, { userId, storeId });
      return true;
    },
  };
}
