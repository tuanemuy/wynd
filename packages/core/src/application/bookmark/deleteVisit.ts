import { Save } from "@repo/core/domain/bookmark/entity";
import type { VisitId } from "@repo/core/domain/bookmark/valueObject";
import type { StoreId, UserId } from "@repo/core/domain/shared/id";
import type { ConflictResult } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";
import { changeSave } from "./changeSave";

export type DeleteVisitResult =
  | Readonly<{ kind: "Deleted" }>
  | Readonly<{ kind: "VisitNotFound" }>
  | Readonly<{ kind: "NotSaved" }>
  | ConflictResult;

export async function deleteVisit({
  container,
  input: { visitId, ...key },
}: ServiceArgs<{
  userId: UserId;
  storeId: StoreId;
  visitId: VisitId;
}>): Promise<DeleteVisitResult> {
  const changed = await changeSave(container, key, (save) =>
    Save.removeVisit(save, visitId),
  );
  return changed.kind === "Changed" ? { kind: "Deleted" } : changed;
}
