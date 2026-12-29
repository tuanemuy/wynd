"use client";

import type {
  AdminStoreView,
  StoreSummary,
} from "@repo/core/application/store/adminStoreView";
import { type Ref, useId, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { ResultCard } from "@/components/ui/ResultCard";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { nameOf } from "../display";
import { ListingCard } from "../ListingCard";
import { SearchField } from "../SearchField";

/** Finds the store that a duplicate becomes a part of. */
export function MergeStore({
  store,
  query,
  found,
  onQuery,
  field,
  busy,
  onChoose,
}: {
  store: AdminStoreView;
  query: string;
  /** What the last search found. `null` before the first. */
  found: Readonly<{ query: string; stores: readonly StoreSummary[] }> | null;
  onQuery: (query: string) => void;
  field: Ref<HTMLInputElement>;
  busy: boolean;
  onChoose: (target: StoreSummary) => void;
}) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [cleared, setCleared] = useState(0);
  const group = useId();

  const others = found?.stores.filter(({ id }) => id !== store.id) ?? [];
  // The store itself is only there to explain a search that finds nothing else.
  const candidates = others.length > 0 ? others : (found?.stores ?? []);
  const [first] = candidates;
  const chosen =
    candidates.length === 1 && first
      ? first
      : candidates.find(({ id }) => id === chosenId);

  return (
    <div className="space-y-3">
      <p
        lang="en"
        className="font-latin text-control tracking-latin text-muted"
      >
        Source listing
      </p>
      <ListingCard store={store} />
      <section className="space-y-3 pt-4">
        <SectionHeading title="Find a match" />
        <SearchField
          key={cleared}
          // The URL still has the words when the search has just been closed.
          initial={cleared === 0 ? query : ""}
          ref={field}
          query={query}
          shown={found?.query ?? null}
          onQuery={onQuery}
        />
        {found && candidates.length === 0 ? (
          <ResultCard
            title="No matching places"
            action={
              <button
                type="button"
                onClick={() => {
                  setCleared(cleared + 1);
                  onQuery("");
                }}
                className={buttonClass("primary")}
              >
                検索を閉じる
              </button>
            }
          >
            店名やリンクを確認してください。
          </ResultCard>
        ) : null}
        {candidates.length > 0 ? (
          <>
            <fieldset className="space-y-3">
              <legend className="sr-only">まとめる先のお店</legend>
              {candidates.map((candidate) => (
                <label
                  key={candidate.id}
                  className="block cursor-pointer rounded-16 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-dock"
                >
                  <input
                    type="radio"
                    name={group}
                    aria-label={nameOf(candidate)}
                    checked={candidate === chosen}
                    onChange={() => setChosenId(candidate.id)}
                    className="peer sr-only"
                  />
                  <span
                    className={`block rounded-16 hover:opacity-80 ${candidates.length > 1 ? "peer-checked:ring-2 peer-checked:ring-dock" : ""}`}
                  >
                    <ListingCard store={candidate} />
                  </span>
                </label>
              ))}
            </fieldset>
            <button
              type="button"
              disabled={chosen === undefined}
              aria-busy={busy}
              onClick={() => chosen && onChoose(chosen)}
              className={`${buttonClass("primary")} aria-busy:opacity-70 disabled:pointer-events-none disabled:bg-line disabled:text-muted`}
            >
              このお店にまとめる
            </button>
            <p className="text-meta font-normal text-muted">
              リンクと保存を選んだお店に移し、元のURLからも開けるようになります。
            </p>
          </>
        ) : null}
      </section>
    </div>
  );
}
