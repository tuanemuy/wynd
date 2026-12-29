"use client";

import type { ReactNode } from "react";
import { buttonClass } from "@/components/ui/Button";
import { ResultCard } from "@/components/ui/ResultCard";

/** Says that the range has no store, or none of the chosen categories. */
export function NoStores({
  filtered,
  onClearFilter,
  onShowMap,
  children = "ほかのカテゴリーを選んでみてください。",
}: {
  filtered: boolean;
  onClearFilter: () => void;
  /** Absent on the map itself. */
  onShowMap?: () => void;
  /** What to do when none is of the chosen categories. */
  children?: ReactNode;
}) {
  if (filtered) {
    return (
      <ResultCard
        role="status"
        title="No matching places"
        gap="small"
        action={
          <button
            type="button"
            onClick={onClearFilter}
            className="min-h-11 rounded-control bg-pale px-[18px] text-control hover:bg-canvas active:opacity-70"
          >
            絞り込みを外す
          </button>
        }
      >
        {children}
      </ResultCard>
    );
  }
  return (
    <ResultCard
      role="status"
      title="No places found"
      action={
        onShowMap ? (
          <button
            type="button"
            onClick={onShowMap}
            className={buttonClass("primary")}
          >
            地図に戻る
          </button>
        ) : null
      }
    >
      地図を動かすか、条件を変えてみてください。
    </ResultCard>
  );
}

/** Says that the range has more stores than the ones that are shown. */
export function MoreStores() {
  return (
    <div role="status" className="rounded-20 bg-surface p-4">
      <p
        lang="en"
        className="font-latin text-body-strong font-semibold tracking-latin"
      >
        Showing nearby places first
      </p>
      <p className="mt-1.5 text-meta font-normal text-muted">
        地図を拡大するか、カテゴリーで絞り込めます。
      </p>
    </div>
  );
}
