import type { UserId } from "@repo/core/domain/shared/id";
import { Save, type SaveKey } from "./entity";

export type ConsolidationPlan = Readonly<{
  insert: readonly Save[];
  update: readonly Save[];
  delete: readonly SaveKey[];
}>;

export const SaveConsolidation = {
  /** Plans how the saves of a guest become those of an account. */
  planUserMerge: (
    accountSaves: readonly Save[],
    guestSaves: readonly Save[],
    accountUserId: UserId,
  ): ConsolidationPlan => {
    const accountSaveOf = new Map(
      accountSaves.map((save) => [save.storeId, save]),
    );
    const insert: Save[] = [];
    const update: Save[] = [];
    for (const guestSave of guestSaves) {
      const accountSave = accountSaveOf.get(guestSave.storeId);
      if (accountSave) update.push(Save.combine(accountSave, guestSave));
      else insert.push({ ...guestSave, userId: accountUserId });
    }
    return {
      insert,
      update,
      delete: guestSaves.map(({ userId, storeId }) => ({ userId, storeId })),
    };
  },
};
