"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { CloseIcon } from "@/components/ui/icons";

/**
 * A modal sheet at the bottom of the screen. The `<dialog>` keeps the focus
 * inside, closes on Escape, and gives the focus back to what opened it.
 */
export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open === open) return;
    if (open) dialog.showModal();
    else dialog.close();
  }, [open]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the browser closes a dialog on Escape
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      // The padding is on the child, so only the backdrop is the dialog itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="mx-auto mt-auto mb-0 max-h-[calc(100dvh-24px)] w-full max-w-[480px] overflow-y-auto rounded-t-20 bg-canvas text-ink backdrop:bg-scrim"
    >
      {open ? (
        <div className="px-5 pt-5 pb-sheet-bottom">
          <div className="flex items-center justify-between">
            <h2 id={titleId} className="text-headline">
              {title}
            </h2>
            <button
              type="button"
              aria-label="閉じる"
              onClick={onClose}
              className="flex size-11 items-center justify-center rounded-999 hover:bg-pale active:opacity-70"
            >
              <CloseIcon />
            </button>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
