"use client";

import { useRef } from "react";
import { CloseIcon, FilterIcon, SearchIcon } from "@/components/ui/icons";

const PROMPT = "地名・駅名・店名で検索";

/** Opens the search and the choice of categories. */
export function TopBar({
  place,
  categoryCount,
  onSearch,
  onClear,
  onFilter,
}: {
  /** What was searched for, while the range is there. */
  place: string | undefined;
  /** How many categories are chosen. */
  categoryCount: number;
  onSearch: () => void;
  onClear: () => void;
  onFilter: () => void;
}) {
  const search = useRef<HTMLButtonElement>(null);
  return (
    <div className="pointer-events-auto relative -mx-1 flex gap-2">
      <div className="relative min-w-0 grow">
        <button
          ref={search}
          type="button"
          aria-label={place ? `${place}（${PROMPT}）` : undefined}
          onClick={onSearch}
          className={`flex h-[54px] w-full items-center gap-3 rounded-999 bg-surface pl-[18px] text-left shadow-raised hover:bg-pale active:opacity-70 ${place ? "pr-[54px]" : "pr-5"}`}
        >
          <SearchIcon className="shrink-0" />
          <span
            className={`min-w-0 truncate text-body-strong ${place ? "" : "text-muted"}`}
          >
            {place ?? PROMPT}
          </span>
        </button>
        {place ? (
          <button
            type="button"
            aria-label="検索をクリア"
            onClick={() => {
              search.current?.focus();
              onClear();
            }}
            className="absolute top-[5px] right-[5px] flex size-11 items-center justify-center rounded-999 hover:bg-pale active:opacity-70"
          >
            <CloseIcon size={18} />
          </button>
        ) : null}
      </div>
      <button
        type="button"
        aria-label={
          categoryCount === 0
            ? "カテゴリーで絞り込む"
            : `カテゴリーで絞り込む（${categoryCount}件を選択中）`
        }
        onClick={onFilter}
        className="relative flex size-[54px] shrink-0 items-center justify-center rounded-999 bg-ink text-surface shadow-raised hover:bg-dock active:opacity-70"
      >
        <FilterIcon />
        {categoryCount === 0 ? null : (
          <span className="absolute -top-[5px] -right-[3px] flex size-[22px] items-center justify-center rounded-999 border border-ink bg-surface text-caption text-ink">
            {categoryCount}
          </span>
        )}
      </button>
    </div>
  );
}
