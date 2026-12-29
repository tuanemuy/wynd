"use client";

import type { Category } from "@repo/core/domain/store/valueObject";
import { useEffect, useEffectEvent, useState } from "react";
import {
  CategoryRow,
  DISPLAYED_CATEGORIES,
} from "@/components/store/CategoryRow";
import { buttonClass } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { formatCategories } from "../search";

type Preview = Readonly<{
  count: number;
  /** There are more than these. */
  hasMore: boolean;
}>;

type Props = Readonly<{
  chosen: readonly Category[];
  /** Tells how many stores a choice would show. */
  preview: ((categories: string | undefined) => Promise<Preview>) | null;
  onApply: (categories: readonly Category[]) => void;
}>;

export function CategorySheet({
  open,
  onClose,
  ...props
}: Props & { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} title="カテゴリー" onClose={onClose} look="round">
      <Choice {...props} />
    </Sheet>
  );
}

function Choice({ chosen, preview, onApply }: Props) {
  const [draft, setDraft] = useState(chosen);
  const count = useCount(draft, preview);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onApply(draft);
      }}
    >
      <p className="mt-0.5 pl-px text-meta font-normal text-muted">
        複数選べます
      </p>
      <ul className="mt-[17.6px] rounded-20 bg-surface">
        {DISPLAYED_CATEGORIES.map((category) => (
          <li key={category}>
            <CategoryRow
              category={category}
              type="checkbox"
              checked={draft.includes(category)}
              onChange={(checked) =>
                setDraft(
                  checked
                    ? [...draft, category]
                    : draft.filter((other) => other !== category),
                )
              }
            />
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setDraft([])}
          className="min-h-button w-[94px] shrink-0 rounded-control text-control text-muted hover:bg-pale active:opacity-70"
        >
          すべて解除
        </button>
        <button type="submit" className={buttonClass("primary")}>
          <span aria-live="polite">
            {count === null ? "表示する" : `${count}を表示`}
          </span>
        </button>
      </div>
    </form>
  );
}

/** "12件", or `null` while it is not known. */
function useCount(
  draft: readonly Category[],
  preview: Props["preview"],
): string | null {
  const categories = formatCategories(draft);
  const [answer, setAnswer] = useState<{
    categories: string | undefined;
    count: string;
  } | null>(null);

  const find = useEffectEvent(
    (chosen: string | undefined) => preview?.(chosen) ?? null,
  );

  useEffect(() => {
    let active = true;
    find(categories)?.then(
      ({ count, hasMore }) => {
        if (!active) return;
        setAnswer({
          categories,
          count: `${count}件${hasMore ? "以上" : ""}`,
        });
      },
      // The choice can be applied without the count.
      () => {},
    );
    return () => {
      active = false;
    };
  }, [categories]);

  return answer && answer.categories === categories ? answer.count : null;
}
