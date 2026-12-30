import type { UserAttachments } from "@repo/core/domain/shared/ports/userAttachments";
import { moveSaves } from "./moveSaves";
import type { SaveRepository } from "./ports/saveRepository";
import { SaveConsolidation } from "./saveConsolidation";

/** `saves` has to be the repository of an open scope. */
export function createUserAttachments(saves: SaveRepository): UserAttachments {
  return {
    moveTo: async (from, to) =>
      moveSaves(
        saves,
        SaveConsolidation.planUserMerge(
          await saves.listByUser(to),
          await saves.listByUser(from),
          to,
        ),
      ),
  };
}
