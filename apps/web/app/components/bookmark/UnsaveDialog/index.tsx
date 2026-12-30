"use client";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export type UnsaveTarget = Readonly<{
  storeId: string;
  name: string;
  visitCount: number;
  memo: string | null;
}>;

/** Whether more than the save itself would be lost. */
export const needsConfirmation = ({
  visitCount,
  memo,
}: Pick<UnsaveTarget, "visitCount" | "memo">): boolean =>
  visitCount > 0 || memo !== null;

const lostWith = ({ visitCount, memo }: UnsaveTarget): string =>
  [visitCount > 0 ? `チェックイン${visitCount}件` : null, memo && "メモ"]
    .filter(Boolean)
    .join("と");

/** Asks before the visits and the memo go with the save. */
export function UnsaveDialog({
  target,
  onConfirm,
  onCancel,
}: {
  /** `null` while nothing is asked. */
  target: UnsaveTarget | null;
  onConfirm: (target: UnsaveTarget) => void;
  onCancel: () => void;
}) {
  return (
    <ConfirmDialog
      open={target !== null}
      title="保存を解除しますか？"
      confirmLabel="保存を解除"
      onConfirm={() => target && onConfirm(target)}
      onCancel={onCancel}
    >
      {target
        ? `「${target.name}」の${lostWith(target)}も削除されます。この操作は取り消せません。`
        : null}
    </ConfirmDialog>
  );
}
