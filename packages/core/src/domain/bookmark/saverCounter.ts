import type { SaverCounter } from "@repo/core/domain/shared/ports/saverCounter";
import type { SaveRepository } from "./ports/saveRepository";

export function createSaverCounter(
  saves: Pick<SaveRepository, "countByStore">,
): SaverCounter {
  return {
    count: async (storeId) => (await saves.countByStore(storeId)).saved,
  };
}
