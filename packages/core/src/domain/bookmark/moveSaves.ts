import type { SaveRepository } from "./ports/saveRepository";
import type { ConsolidationPlan } from "./saveConsolidation";

function expectOk(result: { ok: boolean }): void {
  if (!result.ok) {
    throw new Error("The saves changed while they were being moved");
  }
}

/** `saves` has to be the repository of an open scope. */
export async function moveSaves(
  saves: SaveRepository,
  plan: ConsolidationPlan,
): Promise<void> {
  // Each save is written once, so the calls of a step don't depend on each
  // other. Made at once, they take one round trip.
  await Promise.all(
    plan.insert.map(async (save) => expectOk(await saves.insert(save))),
  );
  await Promise.all(
    plan.update.map(async (save) => expectOk(await saves.update(save))),
  );
  await Promise.all(
    plan.delete.map((key) => saves.delete(key.userId, key.storeId)),
  );
}
