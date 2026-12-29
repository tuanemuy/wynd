"use client";

import { ListIcon, MapIcon } from "@/components/ui/icons";

export type View = "map" | "list";

const OPTIONS = [
  { view: "map", label: "地図", icon: MapIcon },
  { view: "list", label: "一覧", icon: ListIcon },
] as const;

/** `compact` is the size it has on top of a map. */
export function ViewSwitch({
  view,
  onChange,
  compact = false,
}: {
  view: View;
  onChange: (view: View) => void;
  compact?: boolean;
}) {
  return (
    <fieldset
      aria-label="表示"
      className={`grid h-11 shrink-0 grid-cols-2 rounded-999 bg-surface text-control ${compact ? "w-[147px] shadow-raised" : "w-[174px]"}`}
    >
      {OPTIONS.map(({ view: option, label, icon: OptionIcon }) => {
        const selected = option === view;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option)}
            className={`group relative flex items-center justify-center rounded-999 active:opacity-70 ${compact ? "gap-1" : "gap-1.5"} ${selected ? "text-surface" : ""}`}
          >
            <span
              className={`absolute inset-y-1 rounded-999 ${option === "map" ? "right-px left-[4.5px]" : "right-[4.5px] left-px"} ${selected ? "bg-selected" : "group-hover:bg-pale"}`}
            />
            <OptionIcon size={compact ? 16 : 18} className="relative" />
            <span className="relative">{label}</span>
          </button>
        );
      })}
    </fieldset>
  );
}
