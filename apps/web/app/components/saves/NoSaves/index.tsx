"use client";

import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { NoRecords } from "@/components/bookmark/NoRecords";
import { NoStores } from "@/components/explore/StoreCards";
import { buttonClass } from "@/components/ui/Button";

/** Says that nothing is saved, or nothing of the chosen categories. */
export function NoSaves({
  filtered,
  onClearFilter,
}: {
  filtered: boolean;
  onClearFilter: () => void;
}): ReactNode {
  if (filtered) {
    return (
      <div className="pt-7">
        <NoStores filtered onClearFilter={onClearFilter}>
          別のカテゴリーを選んでください。
        </NoStores>
      </div>
    );
  }
  return (
    <NoRecords
      title="No saved places yet"
      action={
        <Link to="/" className={buttonClass("primary")}>
          周辺のお店を見る
        </Link>
      }
    >
      しおりをタップすると、ここに追加されます。
    </NoRecords>
  );
}
