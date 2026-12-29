"use client";

import {
  BookmarkFilledIcon,
  BookmarkIcon,
  CheckIcon,
} from "@/components/ui/icons";

const LOOKS = {
  saved: { label: "保存済み", color: "border-new", icon: "text-new" },
  unsaved: { label: "保存する", color: "border-muted text-muted", icon: "" },
  visited: { label: "チェックイン", color: "border-done", icon: "text-done" },
  unvisited: {
    label: "チェックイン",
    color: "border-muted text-muted",
    icon: "",
  },
} as const;

const ICONS = {
  saved: BookmarkFilledIcon,
  unsaved: BookmarkIcon,
  visited: CheckIcon,
  unvisited: CheckIcon,
} as const;

/** Saves the store or records a visit, and shows whether that was done. */
export function RecordButton({
  look,
  name,
  busy,
  onSelect,
}: {
  look: keyof typeof LOOKS;
  /** What it does, where the label alone does not tell. */
  name?: string | undefined;
  busy: boolean;
  onSelect: () => void;
}) {
  const { label, color, icon } = LOOKS[look];
  const LookIcon = ICONS[look];
  return (
    <button
      type="button"
      aria-label={name}
      aria-busy={busy}
      // The second click of a double click is no second visit.
      onClick={(event) => {
        if (event.detail <= 1) onSelect();
      }}
      className={`flex min-h-button min-w-0 grow basis-0 items-center justify-center gap-2 rounded-control border bg-surface px-2 text-body hover:bg-pale active:opacity-70 ${color}`}
    >
      <LookIcon size={20} className={icon} />
      {label}
    </button>
  );
}
