"use client";

import { FilterIcon, SearchIcon } from "@/components/ui/icons";

/** Opens the search and the choice of categories. */
export function TopBar({
  place,
  categoryCount,
  onSearch,
  onFilter,
}: {
  /** Where the shown range is. */
  place: string;
  /** How many categories are chosen. */
  categoryCount: number;
  onSearch: () => void;
  onFilter: () => void;
}) {
  return (
    <div className="pointer-events-auto relative -mx-1 flex gap-2">
      <button
        type="button"
        onClick={onSearch}
        className="flex h-[54px] min-w-0 grow items-start gap-3 rounded-999 bg-surface pt-1.5 pr-5 pl-[18px] text-left shadow-raised hover:bg-pale active:opacity-70"
      >
        <SearchIcon className="mt-2.5" />
        <span className="min-w-0">
          <span className="block truncate text-body-strong">
            地名・駅名・店名で検索
          </span>
          <span className="mt-0.5 block truncate text-[11px]/[17.17px] text-muted">
            {place}
          </span>
        </span>
      </button>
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
