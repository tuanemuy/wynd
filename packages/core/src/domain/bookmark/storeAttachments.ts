import type { StoreAttachments } from "@repo/core/domain/shared/ports/storeAttachments";
import { moveSaves } from "./moveSaves";
import type { SaveRepository } from "./ports/saveRepository";
import { SaveConsolidation } from "./saveConsolidation";

/** `saves` has to be the repository of an open scope. */
export function createStoreAttachments(
  saves: SaveRepository,
): StoreAttachments {
  return {
    moveTo: async (source, target) =>
      moveSaves(
        saves,
        SaveConsolidation.planStoreMerge(
          await saves.listByStore(target),
          await saves.listByStore(source),
          target,
        ),
      ),
  };
}
