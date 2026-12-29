"use client";

import { BookmarkFilledIcon, BookmarkIcon } from "@/components/ui/icons";

/** The mark of a card that tells whether the store is saved. */
export function SaveBadge({
  label,
  saved,
  onPhoto = false,
  busy = false,
  onSelect,
  className = "",
}: {
  label: string;
  saved: boolean;
  onPhoto?: boolean;
  busy?: boolean;
  onSelect: () => void;
  className?: string;
}) {
  const SaveIcon = saved ? BookmarkFilledIcon : BookmarkIcon;
  const border = saved
    ? "border border-new"
    : onPhoto
      ? ""
      : "border border-muted";
  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={busy}
      onClick={onSelect}
      className={`group absolute right-2 z-1 flex size-11 items-center justify-center rounded-12 active:opacity-70 ${className}`}
    >
      <span
        className={`flex size-[31px] items-center justify-center rounded-8 bg-surface group-hover:bg-pale ${border} ${saved ? "text-new" : "text-muted"}`}
      >
        <SaveIcon size={18} />
      </span>
    </button>
  );
}
