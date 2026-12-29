"use client";

import type { MySave } from "@repo/core/application/bookmark/listMySaves";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useRef, useState } from "react";
import { CategoryChips } from "@/components/explore/CategoryChips";
import { CategorySheet } from "@/components/explore/CategorySheet";
import { formatCategories, parseCategories } from "@/components/explore/search";
import { circleButtonClass } from "@/components/ui/CircleButton";
import { Deferred } from "@/components/ui/Deferred";
import {
  ChevronIcon,
  FilterIcon,
  ListIcon,
  MapIcon,
} from "@/components/ui/icons";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { LoadingCards } from "@/components/ui/LoadingCard";
import type { View } from "@/components/ui/ViewSwitch";
import { SavedStores } from "../SavedStores";
import type { SavesSearch } from "../search";

/** The stores that the user has saved. The URL holds what is shown. */
export function Saves({
  search,
  result,
  countSaves,
  onRetry,
  onChange,
}: {
  search: SavesSearch;
  /** `null` when the saves did not load. */
  result: Promise<readonly MySave[]> | null;
  countSaves: (categories: string | undefined) => Promise<number>;
  onRetry: () => void;
  onChange: (
    change: Readonly<{
      [Key in keyof SavesSearch]: SavesSearch[Key] | undefined;
    }>,
  ) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const categories = parseCategories(search.categories) ?? [];
  const filtered = categories.length > 0;
  const view: View = mapFailed ? "list" : (search.view ?? "list");
  const filterBy = (chosen: typeof categories) =>
    onChange({ categories: formatCategories(chosen) });
  const ViewIcon = view === "map" ? ListIcon : MapIcon;

  return (
    <>
      <div className="mt-1 flex items-center justify-between">
        <h1
          ref={heading}
          tabIndex={-1}
          lang="en"
          className="font-latin text-headline font-medium tracking-headline outline-none"
        >
          Places
        </h1>
        <Link
          to="/visits"
          className="-my-1.5 flex min-h-11 items-center gap-2 text-meta font-normal text-muted hover:underline active:opacity-70"
        >
          チェックイン履歴
          <ChevronIcon />
        </Link>
      </div>
      <div className="mt-[18px] mb-3 flex items-start justify-between gap-2">
        <div className="flex min-w-0 gap-2">
          {filtered ? (
            <button
              type="button"
              aria-label={`カテゴリーで絞り込む（${categories.length}件を選択中）`}
              onClick={() => setChoosing(true)}
              className={`${circleButtonClass} shrink-0`}
            >
              <FilterIcon size={20} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setChoosing(true)}
              className="flex h-11 items-center gap-2 rounded-999 bg-surface pr-[17px] pl-3 text-control hover:bg-pale active:opacity-70"
            >
              <FilterIcon size={20} />
              カテゴリー
            </button>
          )}
          <CategoryChips
            categories={categories}
            onRemove={(category) =>
              filterBy(categories.filter((other) => other !== category))
            }
          />
        </div>
        <button
          type="button"
          aria-label={view === "map" ? "一覧で見る" : "地図で見る"}
          onClick={() => {
            setMapFailed(false);
            onChange({ view: view === "map" ? undefined : "map" });
          }}
          className={`${circleButtonClass} shrink-0`}
        >
          <ViewIcon size={20} />
        </button>
      </div>
      {mapFailed ? (
        <Hint>地図を表示できません。一覧でお店を探せます。</Hint>
      ) : null}
      {result === null ? (
        <div className="mt-[88px]">
          <LoadFailure
            text="通信環境を確認して、もう一度お試しください。"
            onRetry={onRetry}
          />
        </div>
      ) : (
        <Deferred
          key={search.categories ?? ""}
          promise={result}
          fallback={<LoadingCards />}
        >
          {(saves) => (
            <SavedStores
              saves={saves}
              view={view}
              filtered={filtered}
              heading={heading}
              onClearFilter={() => filterBy([])}
              onMapFail={() => setMapFailed(true)}
            />
          )}
        </Deferred>
      )}
      <CategorySheet
        open={choosing}
        chosen={categories}
        preview={async (chosen) => ({
          count: await countSaves(chosen),
          hasMore: false,
        })}
        onClose={() => setChoosing(false)}
        onApply={(chosen) => {
          setChoosing(false);
          filterBy(chosen);
        }}
      />
    </>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      className="mb-3 rounded-20 bg-surface p-4 text-meta font-normal text-muted"
    >
      {children}
    </p>
  );
}
