"use client";

import { type ReactNode, useId } from "react";
import { CloseIcon } from "@/components/ui/icons";
import { useModal } from "@/components/ui/useModal";

/**
 * A modal sheet at the bottom of the screen. The `<dialog>` keeps the focus
 * inside, closes on Escape, and gives the focus back to what opened it.
 */
export function Sheet({
  open,
  title,
  onClose,
  look = "plain",
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  /** `round` has larger corners at the top. */
  look?: "plain" | "round";
  children: ReactNode;
}) {
  const modal = useModal(open, onClose);
  const titleId = useId();

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the browser closes a dialog on Escape
    <dialog
      {...modal}
      aria-labelledby={titleId}
      // The padding is on the child, so only the backdrop is the dialog itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={`mx-auto mt-auto mb-0 max-h-[calc(100dvh-24px)] w-full max-w-[480px] overflow-y-auto bg-canvas text-ink backdrop:bg-scrim ${look === "round" ? "rounded-t-sheet-large" : "rounded-t-sheet"}`}
    >
      {open ? (
        <div
          className={`px-5 pb-sheet-bottom ${look === "round" ? "pt-4" : "pt-5"}`}
        >
          <div className="flex items-center justify-between">
            <h2 id={titleId} className="text-headline">
              {title}
            </h2>
            <button
              type="button"
              aria-label="閉じる"
              onClick={onClose}
              className="flex size-11 shrink-0 items-center justify-center rounded-999 hover:bg-pale active:opacity-70"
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
