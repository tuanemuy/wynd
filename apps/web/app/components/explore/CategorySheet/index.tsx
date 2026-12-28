"use client";

import type { FindStoresNearbyResult } from "@repo/core/application/store/findStoresNearby";
import type { Category } from "@repo/core/domain/store/valueObject";
import { useEffect, useEffectEvent, useState } from "react";
import { CATEGORY_DISPLAY, isCategory } from "@/components/store/category";
import { buttonClass } from "@/components/ui/Button";
import { CheckIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/Sheet";
import { formatCategories } from "../search";

const DISPLAYED = Object.keys(CATEGORY_DISPLAY).filter(isCategory);

type Props = Readonly<{
  chosen: readonly Category[];
  /** Finds the stores of a choice, to tell how many there are. */
  preview:
    | ((categories: string | undefined) => Promise<FindStoresNearbyResult>)
    | null;
  onApply: (categories: readonly Category[]) => void;
}>;

export function CategorySheet({
  open,
  onClose,
  ...props
}: Props & { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} title="カテゴリー" onClose={onClose}>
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
      <p className="text-meta font-normal text-muted">複数選べます</p>
      <ul className="mt-4 rounded-20 bg-surface">
        {DISPLAYED.map((category, index) => {
          const { label, icon: CategoryIcon } = CATEGORY_DISPLAY[category];
          return (
            <li key={category}>
              <label className="flex h-[54px] cursor-pointer items-center gap-3 rounded-20 pr-4 pl-3 hover:bg-pale has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-dock">
                <span className="flex size-[38px] shrink-0 items-center justify-center rounded-12 bg-pale">
                  <CategoryIcon size={20} />
                </span>
                <span
                  className={`flex h-full grow items-center justify-between ${index === DISPLAYED.length - 1 ? "" : "border-b border-line"}`}
                >
                  {label}
                  <span className="relative flex size-[22px] items-center justify-center">
                    <input
                      type="checkbox"
                      checked={draft.includes(category)}
                      onChange={(event) =>
                        setDraft(
                          event.target.checked
                            ? [...draft, category]
                            : draft.filter((other) => other !== category),
                        )
                      }
                      className="peer absolute inset-0 cursor-pointer appearance-none rounded-[6px] border-field border-muted outline-none checked:border-done checked:bg-done"
                    />
                    <CheckIcon className="pointer-events-none relative hidden peer-checked:block" />
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setDraft([])}
          className="min-h-button w-[94px] shrink-0 rounded-control text-control font-normal text-muted hover:bg-pale active:opacity-70"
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
      ({ stores, hasMore }) => {
        if (!active) return;
        const count = `${stores.length}件${hasMore ? "以上" : ""}`;
        setAnswer({ categories, count });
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
