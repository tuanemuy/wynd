"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { CloseIcon } from "@/components/ui/icons";
import { useModal } from "@/components/ui/useModal";

const LOOKS = {
  plain: { corners: "rounded-t-sheet", padding: "px-5 pt-5", titleRow: "" },
  round: {
    corners: "rounded-t-sheet-large",
    padding: "px-5 pt-4",
    titleRow: "",
  },
  /** Fields, a little wider than the title. */
  form: {
    corners: "rounded-t-sheet",
    padding: "px-[15px] pt-3.5",
    titleRow: "-mr-px pl-[5px]",
  },
} as const;

/**
 * A modal sheet at the bottom of the screen. The `<dialog>` keeps the focus
 * inside, closes on Escape, and gives the focus back to what opened it.
 */
export function Sheet({
  open,
  title,
  onClose,
  look = "plain",
  locked = false,
  announced = false,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  look?: keyof typeof LOOKS;
  /** Can't be closed, while something is being sent. */
  locked?: boolean;
  /** Takes the focus to the title, when an open sheet turns to a result. */
  announced?: boolean;
  children: ReactNode;
}) {
  const modal = useModal(open, onClose, { locked });
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open && announced) heading.current?.focus();
  }, [open, announced]);
  const { corners, padding, titleRow } = LOOKS[look];

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the browser closes a dialog on Escape
    <dialog
      {...modal}
      aria-labelledby={titleId}
      // The padding is on the child, so only the backdrop is the dialog itself.
      onClick={(event) => {
        if (event.target === event.currentTarget && !locked) onClose();
      }}
      className={`mx-auto mt-auto mb-0 max-h-[calc(100dvh-24px)] w-full max-w-[480px] overflow-y-auto bg-canvas text-ink backdrop:bg-scrim ${corners}`}
    >
      {open ? (
        <div className={`pb-sheet-bottom ${padding}`}>
          <div className={`flex h-11 items-center justify-between ${titleRow}`}>
            <h2
              ref={heading}
              id={titleId}
              tabIndex={announced ? -1 : undefined}
              className="text-headline outline-none"
            >
              {title}
            </h2>
            {locked ? null : (
              <button
                type="button"
                aria-label="閉じる"
                onClick={onClose}
                className="flex size-11 shrink-0 items-center justify-center rounded-999 hover:bg-pale active:opacity-70"
              >
                <CloseIcon />
              </button>
            )}
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
