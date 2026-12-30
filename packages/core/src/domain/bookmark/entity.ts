import type { StoreId, UserId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import { err, ok, type Result } from "@repo/core/lib/result";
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

export type VisitNotFound = Readonly<{ kind: "VisitNotFound" }>;

export type SaveKey = Pick<Save, "userId" | "storeId">;

const oldestFirst = (visits: readonly Visit[]): readonly Visit[] =>
  [...visits].sort((a, b) => a.visitedAt.getTime() - b.visitedAt.getTime());

function combineVisits(
  primary: readonly Visit[],
  secondary: readonly Visit[],
): readonly Visit[] {
  const ids = new Set(primary.map((visit) => visit.id));
  return oldestFirst([
    ...primary,
    ...secondary.filter((visit) => !ids.has(visit.id)),
  ]);
}

export const Save = {
  create: (userId: UserId, storeId: StoreId, now: Instant): Save => ({
    userId,
    storeId,
    savedAt: now,
    visits: [],
    memo: null,
  }),

  recordVisit: (save: Save, visitId: VisitId, now: Instant): Save => ({
    ...save,
    visits: oldestFirst([...save.visits, { id: visitId, visitedAt: now }]),
  }),

  removeVisit: (save: Save, visitId: VisitId): Result<Save, VisitNotFound> => {
    const visits = save.visits.filter(({ id }) => id !== visitId);
    return visits.length === save.visits.length
      ? err({ kind: "VisitNotFound" })
      : ok({ ...save, visits });
  },

  /** `null` removes the memo. */
  setMemo: (save: Save, memo: Memo | null): Save => ({ ...save, memo }),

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
