import type { OwnerSession } from "@repo/core/domain/account/entity";
import type { OwnerSessionRepository } from "@repo/core/domain/account/ports/ownerSessionRepository";
import type { TokenHash } from "@repo/core/domain/account/valueObject";
import type { OwnerActor } from "@repo/core/domain/shared/actor";
import { asc, lte } from "drizzle-orm";
import { ownerSessions } from "../schema";
import type { Scope } from "../scope";
import { limitWithin } from "./limit";
import { rehydrate } from "./rehydrate";

type OwnerSessionRow = typeof ownerSessions.$inferSelect;

const toRow = ({
  owner: { identity, handle },
  ...session
}: OwnerSession): OwnerSessionRow => ({ ...session, ...identity, handle });

const toOwnerSession = (row: OwnerSessionRow): OwnerSession =>
  rehydrate(
    "owner session",
    row,
    () => {
      const { provider, accountId, handle, tokenHash, ...session } = row;
      return {
        ...session,
        tokenHash: tokenHash as TokenHash,
        owner: { identity: { provider, accountId }, handle } as OwnerActor,
      };
    },
    toRow,
  );

export function createOwnerSessionRepository(
  scope: Scope,
): OwnerSessionRepository {
  return {
    find: async (tokenHash) => {
      const row = await scope.lookup(ownerSessions, { tokenHash });
      return row ? toOwnerSession(row) : null;
    },

    insert: async (session) => scope.put(ownerSessions, toRow(session)),

    deleteExpired: (now, limit) =>
      scope.inTurn("expired owner sessions", async () => {
        const most = limitWithin(limit, 1000);
        const expired = await scope.read((db) =>
          db
            .select({ tokenHash: ownerSessions.tokenHash })
            .from(ownerSessions)
            .where(lte(ownerSessions.expiresAt, now))
            .orderBy(asc(ownerSessions.tokenHash))
            .limit(most),
        );
        for (const { tokenHash } of expired) {
          scope.remove(ownerSessions, { tokenHash });
        }
        return expired.length;
      }),
  };
}
