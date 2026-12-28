import type { UserAttachments } from "@repo/core/domain/shared/ports/userAttachments";
import type { SaveRepository } from "./ports/saveRepository";
import { SaveConsolidation } from "./saveConsolidation";

function expectOk(result: { ok: boolean }): void {
  if (!result.ok) {
    throw new Error("The saves changed while they were being moved");
  }
}

/** `saves` has to be the repository of an open scope. */
export function createUserAttachments(saves: SaveRepository): UserAttachments {
  return {
    moveTo: async (from, to) => {
      const plan = SaveConsolidation.planUserMerge(
        await saves.listByUser(to),
        await saves.listByUser(from),
        to,
      );
      for (const save of plan.insert) expectOk(await saves.insert(save));
      for (const save of plan.update) expectOk(await saves.update(save));
      for (const key of plan.delete) {
        await saves.delete(key.userId, key.storeId);
      }
    },
  };
}
