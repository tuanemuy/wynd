import { Save } from "@repo/core/domain/bookmark/entity";
import { Memo } from "@repo/core/domain/bookmark/valueObject";
import type { StoreId, UserId } from "@repo/core/domain/shared/id";
import { ok } from "@repo/core/lib/result";
import type { ConflictResult } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";
import { changeSave } from "./changeSave";

export type SetMemoResult =
  | Readonly<{ kind: "Updated" }>
  | Readonly<{ kind: "InvalidMemo" }>
  | Readonly<{ kind: "NotSaved" }>
  | ConflictResult;

/** A blank memo removes the one there is. */
export async function setMemo({
  container,
  input: { memo: raw, ...key },
}: ServiceArgs<{
  userId: UserId;
  storeId: StoreId;
  memo: string;
}>): Promise<SetMemoResult> {
  const memo = Memo.parse(raw);
  if (!memo.ok) return { kind: "InvalidMemo" };
  const changed = await changeSave<never>(container, key, (save) =>
    ok(Save.setMemo(save, memo.value)),
  );
  return changed.kind === "Changed" ? { kind: "Updated" } : changed;
}
