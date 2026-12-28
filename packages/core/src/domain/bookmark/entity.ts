import type { StoreId, UserId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import type { Memo, VisitId } from "./valueObject";

export type Visit = Readonly<{ id: VisitId; visitedAt: Instant }>;

/** Identified by `userId` and `storeId`. */
export type Save = Readonly<{
  userId: UserId;
  storeId: StoreId;
  savedAt: Instant;
  /** Oldest first. Ids do not repeat. */
  visits: readonly Visit[];
  memo: Memo | null;
}>;

export type SaveKey = Pick<Save, "userId" | "storeId">;

function combineVisits(
  primary: readonly Visit[],
  secondary: readonly Visit[],
): readonly Visit[] {
  const ids = new Set(primary.map((visit) => visit.id));
  return [...primary, ...secondary.filter((visit) => !ids.has(visit.id))].sort(
    (a, b) => a.visitedAt.getTime() - b.visitedAt.getTime(),
  );
}

export const Save = {
  /** Merges two saves into one that keeps the identity of `primary`. */
  combine: (primary: Save, secondary: Save): Save => ({
    userId: primary.userId,
    storeId: primary.storeId,
    savedAt:
      primary.savedAt <= secondary.savedAt
        ? primary.savedAt
        : secondary.savedAt,
    visits: combineVisits(primary.visits, secondary.visits),
    memo: primary.memo ?? secondary.memo,
  }),
};
