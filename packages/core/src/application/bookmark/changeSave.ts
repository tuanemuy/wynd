import type { Save, SaveKey } from "@repo/core/domain/bookmark/entity";
import { StoreLocator } from "@repo/core/domain/store/storeLocator";
import type { Result } from "@repo/core/lib/result";
import type { Container } from "../di/types";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";

/** Replaces the save of the store that `storeId` leads to with a changed one. */
export function changeSave<E>(
  { unitsOfWork }: Container,
  { userId, storeId }: SaveKey,
  change: (save: Save) => Result<Save, E>,
): Promise<
  | Readonly<{ kind: "Changed" }>
  | Readonly<{ kind: "NotSaved" }>
  | ConflictResult
  | E
> {
  return runUnitOfWork(unitsOfWork.bookmark, async ({ stores, saves }) => {
    const located = await StoreLocator.current(stores, storeId);
    if (located.kind === "notFound") return { kind: "NotSaved" };
    const save = await saves.find(userId, located.store.id);
    if (!save) return { kind: "NotSaved" };
    const changed = change(save);
    if (!changed.ok) return changed.error;
    const updated = await saves.update(changed.value);
    return updated.ok ? { kind: "Changed" } : updated.error;
  });
}
