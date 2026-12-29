import type { Save } from "@repo/core/domain/bookmark/entity";
import type { StoreId, UserId } from "@repo/core/domain/shared/id";
import { type SavedStatus, Store } from "@repo/core/domain/store/entity";
import { StoreLocator } from "@repo/core/domain/store/storeLocator";
import type { ServiceArgs } from "../types";

export type GetMySaveResult =
  | Readonly<{ kind: "Saved"; save: Save; status: SavedStatus }>
  | Readonly<{ kind: "NotSaved" }>;

export async function getMySave({
  container: { repositories },
  input: { userId, storeId },
}: ServiceArgs<{
  userId: UserId;
  storeId: StoreId;
}>): Promise<GetMySaveResult> {
  const located = await StoreLocator.current(repositories.stores, storeId);
  if (located.kind === "notFound") return { kind: "NotSaved" };
  const { store } = located;
  const save = await repositories.saves.find(userId, store.id);
  return save
    ? { kind: "Saved", save, status: Store.savedStatus(store) }
    : { kind: "NotSaved" };
}
