import type { Save, Visit } from "@repo/core/domain/bookmark/entity";
import type { SaveRepository } from "@repo/core/domain/bookmark/ports/saveRepository";
import { Memo, VisitId } from "@repo/core/domain/bookmark/valueObject";
import { StoreId, UserId } from "@repo/core/domain/shared/id";
import { err, ok } from "@repo/core/lib/result";
import { asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { saves } from "../schema";
import type { Scope } from "../scope";
import { checkUnique, rehydrate, valid } from "./rehydrate";

type SaveRow = typeof saves.$inferSelect;

const visitsSchema = z.array(z.object({ id: z.string(), visitedAt: z.int() }));

const visitsToJson = (visits: readonly Visit[]) =>
  visits.map(({ id, visitedAt }) => ({ id, visitedAt: visitedAt.getTime() }));

const toRow = (save: Save): SaveRow => ({
  ...save,
  visits: visitsToJson(save.visits),
});

function toSave(row: SaveRow): Save {
  return rehydrate(
    `save of ${row.storeId}`,
    row,
    () => {
      const visits = visitsSchema.parse(row.visits);
      checkUnique(
        visits.map((visit) => visit.id),
        "The visits repeat an id",
      );
      return {
        userId: UserId.create(row.userId),
        storeId: StoreId.create(row.storeId),
        savedAt: row.savedAt,
        visits: visits.map(({ id, visitedAt }) => ({
          id: VisitId.create(id),
          visitedAt: new Date(visitedAt),
        })),
        memo: row.memo === null ? null : valid(Memo.parse(row.memo)),
      };
    },
    toRow,
  );
}

export function createSaveRepository(scope: Scope): SaveRepository {
  // Looks the key up alone, so that writes of the same save do not contend.
  const isStored = async (userId: UserId, storeId: StoreId) =>
    (await scope.lookup(saves, { userId, storeId }, [])) !== undefined;

  // The writes of one save go in turn, and those of others at once.
  const inTurn = <T>(
    { userId, storeId }: Pick<Save, "userId" | "storeId">,
    work: () => Promise<T>,
  ) => scope.inTurn(`save ${userId} ${storeId}`, work);

  return {
    find: async (userId, storeId) => {
      const row = await scope.lookup(saves, { userId, storeId });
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

    listByStore: async (storeId) => {
      const rows = await scope.read((db) =>
        db
          .select()
          .from(saves)
          .where(eq(saves.storeId, storeId))
          .orderBy(asc(saves.userId)),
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

    insert: (save) =>
      inTurn(save, async () => {
        if (await isStored(save.userId, save.storeId)) {
          return err({ kind: "AlreadySaved" });
        }
        scope.put(saves, toRow(save));
        return ok();
      }),

    update: (save) =>
      inTurn(save, async () => {
        if (!(await isStored(save.userId, save.storeId))) {
          return err({ kind: "NotSaved" });
        }
        scope.put(saves, toRow(save));
        return ok();
      }),

    delete: (userId, storeId) =>
      inTurn({ userId, storeId }, async () => {
        if (!(await isStored(userId, storeId))) return false;
        scope.remove(saves, { userId, storeId });
        return true;
      }),
  };
}
