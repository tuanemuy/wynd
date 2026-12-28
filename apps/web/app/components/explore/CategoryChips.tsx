"use client";

import type { Category } from "@repo/core/domain/store/valueObject";
import { CATEGORY_DISPLAY } from "@/components/store/category";
import { CloseIcon } from "@/components/ui/icons";

/** The chosen categories. Each one can be taken back. */
export function CategoryChips({
  categories,
  onRemove,
}: {
  categories: readonly Category[];
  onRemove: (category: Category) => void;
}) {
  if (categories.length === 0) return null;
  return (
    <ul
      aria-label="選んだカテゴリー"
      className="pointer-events-none flex flex-wrap gap-x-2"
    >
      {categories.map((category) => {
        const { label } = CATEGORY_DISPLAY[category];
        return (
          <li key={category}>
            <button
              type="button"
              aria-label={`${label}を外す`}
              onClick={() => onRemove(category)}
              className="group pointer-events-auto flex h-11 items-center rounded-999 active:opacity-70"
            >
              <span className="flex h-[37px] items-center gap-2 rounded-999 bg-dock pr-[17px] pl-[15px] text-control text-surface group-hover:bg-selected">
                {label}
                <CloseIcon size={11} />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
