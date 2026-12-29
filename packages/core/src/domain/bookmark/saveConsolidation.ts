import type { StoreId, UserId } from "@repo/core/domain/shared/id";
import { Save, type SaveKey } from "./entity";

export type ConsolidationPlan = Readonly<{
  insert: readonly Save[];
  update: readonly Save[];
  delete: readonly SaveKey[];
}>;

/** Plans how the saves of `moving` come under another key. */
function plan(
  staying: readonly Save[],
  moving: readonly Save[],
  matchOf: (save: Save) => string,
  rekey: (save: Save) => Save,
): ConsolidationPlan {
  const stayingOf = new Map(staying.map((save) => [matchOf(save), save]));
  const insert: Save[] = [];
  const update: Save[] = [];
  for (const save of moving) {
    const primary = stayingOf.get(matchOf(save));
    if (primary) update.push(Save.combine(primary, save));
    else insert.push(rekey(save));
  }
  return {
    insert,
    update,
    delete: moving.map(({ userId, storeId }) => ({ userId, storeId })),
  };
}

export const SaveConsolidation = {
  /** Plans how the saves of a guest become those of an account. */
  planUserMerge: (
    accountSaves: readonly Save[],
    guestSaves: readonly Save[],
    accountUserId: UserId,
  ): ConsolidationPlan =>
    plan(
      accountSaves,
      guestSaves,
      (save) => save.storeId,
      (save) => ({ ...save, userId: accountUserId }),
    ),

  /** Plans how the saves of a duplicate become those of the store that stays. */
  planStoreMerge: (
    targetSaves: readonly Save[],
    sourceSaves: readonly Save[],
    targetStoreId: StoreId,
  ): ConsolidationPlan =>
    plan(
      targetSaves,
      sourceSaves,
      (save) => save.userId,
      (save) => ({ ...save, storeId: targetStoreId }),
    ),
};
