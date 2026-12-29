"use client";

import { type ReactNode, useId } from "react";
import { buttonClass } from "@/components/ui/Button";
import { useModal } from "@/components/ui/useModal";

/** Asks before something that can't be undone. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  /** Also called when the dialog closes in another way. */
  onCancel: () => void;
}) {
  const ref = useModal(open);
  const [titleId, textId] = [useId(), useId()];

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the browser closes a dialog on Escape
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={textId}
      onClose={onCancel}
      // The padding is on the child, so only the backdrop is the dialog itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
      className="m-auto w-[calc(100%-24px)] max-w-[366px] overflow-y-auto rounded-20 bg-surface text-ink backdrop:bg-scrim"
    >
      {open ? (
        <div className="p-6">
          <h2 id={titleId} className="text-headline">
            {title}
          </h2>
          <p
            id={textId}
            className="mt-2 text-body font-normal text-muted [overflow-wrap:anywhere]"
          >
            {children}
          </p>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onCancel}
              className={buttonClass("quiet")}
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={buttonClass("primary")}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
