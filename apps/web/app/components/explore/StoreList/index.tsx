"use client";

import type { ReactNode } from "react";
import { StoreCard } from "@/components/store/StoreCard";
import { Deferred } from "@/components/ui/Deferred";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { LoadingCards } from "@/components/ui/LoadingCard";
import { ExploreHeading } from "../ExploreHeading";
import { MapPreview } from "../MapPreview";
import { type NearbyStores, useNearbySaves } from "../nearbySaves";
import type { Range } from "../range";
import { MoreStores, NoStores } from "../StoreCards";
import type { Shown } from "../shown";

/** The nearby screen as a list. */
export function StoreList({
  shown,
  place,
  filtered,
  viewSwitch,
  notice,
  chips,
  onClearFilter,
  onShowMap,
}: {
  shown: Extract<Shown, { kind: "stores" }>;
  /** Where the range is. */
  place: string;
  filtered: boolean;
  viewSwitch: ReactNode;
  notice: ReactNode;
  chips: ReactNode;
  onClearFilter: () => void;
  onShowMap: () => void;
}) {
  return (
    <Deferred
      key={shown.requestKey}
      promise={shown.result}
      fallback={
        <>
          <ExploreHeading text={ORDER} controls={viewSwitch} />
          {notice}
          {chips}
          <LoadingCards />
        </>
      }
    >
      {(result) =>
        result === null ? (
          <>
            <ExploreHeading text={place} controls={viewSwitch} />
            {notice}
            {chips}
            <div className="mt-16">
              <LoadFailure onRetry={shown.onRetry} />
            </div>
          </>
        ) : (
          <>
            <ExploreHeading
              text={
                result.hasMore ? ORDER : `${result.stores.length}件 · ${ORDER}`
              }
              controls={viewSwitch}
            />
            {notice}
            {chips}
            <Stores
              result={result}
              range={shown.range}
              filtered={filtered}
              onClearFilter={onClearFilter}
              onShowMap={onShowMap}
            />
          </>
        )
      }
    </Deferred>
  );
}

const ORDER = "中心から近い順";

function Stores({
  result: { stores, hasMore, savedIds },
  range,
  filtered,
  onClearFilter,
  onShowMap,
}: {
  result: NearbyStores;
  range: Range;
  filtered: boolean;
  onClearFilter: () => void;
  onShowMap: () => void;
}) {
  const saveOf = useNearbySaves(savedIds);
  if (stores.length === 0) {
    return (
      <div className="space-y-3">
        {filtered ? null : <MapPreview range={range} />}
        <NoStores
          filtered={filtered}
          onClearFilter={onClearFilter}
          onShowMap={onShowMap}
        />
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {hasMore ? <MoreStores /> : null}
      <ol
        aria-label="周辺のお店"
        className={
          filtered ? "space-y-4" : hasMore ? "space-y-3" : "space-y-3 pt-1"
        }
      >
        {stores.map((store, index) => (
          <li key={store.id}>
            <StoreCard
              store={store}
              save={saveOf(store.id)}
              look={
                filtered ? "filtered" : index === 0 ? "featured" : "compact"
              }
            />
          </li>
        ))}
      </ol>
    </div>
  );
}
