import type { UserSession } from "@repo/core/domain/account/entity";
import type { UserSessionRepository } from "@repo/core/domain/account/ports/userSessionRepository";
import type { TokenHash } from "@repo/core/domain/account/valueObject";
import { UserId } from "@repo/core/domain/shared/id";
import { asc, eq } from "drizzle-orm";
import { userSessions } from "../schema";
import type { Scope } from "../scope";
import { rehydrate } from "./rehydrate";

type SessionRow = typeof userSessions.$inferSelect;

const toRow = (session: UserSession): SessionRow => ({ ...session });

const toSession = (row: SessionRow): UserSession =>
  rehydrate(
    "user session",
    row,
    () => ({
      ...row,
      tokenHash: row.tokenHash as TokenHash,
      userId: UserId.create(row.userId),
    }),
    toRow,
  );

export function createUserSessionRepository(
  scope: Scope,
): UserSessionRepository {
  return {
    find: async (tokenHash) => {
      const row = await scope.lookup(userSessions, { tokenHash });
      return row ? toSession(row) : null;
    },

    insert: async (session) => scope.put(userSessions, toRow(session)),

    delete: async (tokenHash) => scope.remove(userSessions, { tokenHash }),

    deleteByUser: (userId) =>
      scope.inTurn(`sessions of ${userId}`, async () => {
        const sessions = await scope.read((db) =>
          db
            .select({ tokenHash: userSessions.tokenHash })
            .from(userSessions)
            .where(eq(userSessions.userId, userId))
            .orderBy(asc(userSessions.tokenHash)),
        );
        for (const { tokenHash } of sessions) {
          scope.remove(userSessions, { tokenHash });
        }
        return sessions.length;
      }),
  };
}
