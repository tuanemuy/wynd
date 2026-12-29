"use client";

import { SavedMarkIcon, UnsavedMarkIcon } from "@/components/ui/icons";

/** The mark of a card that tells whether the store is saved. */
export function SaveBadge({
  label,
  saved,
  busy = false,
  onSelect,
  className = "",
}: {
  label: string;
  saved: boolean;
  busy?: boolean;
  onSelect: () => void;
  className?: string;
}) {
  const MarkIcon = saved ? SavedMarkIcon : UnsavedMarkIcon;
  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={busy}
      onClick={onSelect}
      className={`group absolute right-2 z-1 flex size-11 items-center justify-center rounded-12 active:opacity-70 ${saved ? "text-new" : "text-muted"} ${className}`}
    >
      <MarkIcon />
    </button>
  );
}
