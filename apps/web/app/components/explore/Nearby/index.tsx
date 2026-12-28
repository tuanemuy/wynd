"use client";

import type { FindStoresNearbyResult } from "@repo/core/application/store/findStoresNearby";
import { type ReactNode, useEffect } from "react";
import { StoreCard } from "@/components/store/StoreCard";
import { buttonClass } from "@/components/ui/Button";
import { Deferred } from "@/components/ui/Deferred";
import { LoadingCards } from "@/components/ui/LoadingCard";
import { ResultCard } from "@/components/ui/ResultCard";
import { type View, ViewSwitch } from "@/components/ui/ViewSwitch";
import { ExploreHeading } from "../ExploreHeading";
import { rememberRange } from "../lastRange";
import type { Range } from "../range";
import { StoreMap } from "../StoreMap";

type Props = Readonly<{
  range: Range;
  /** Names what `result` was asked for. */
  requestKey: string;
  result: Promise<FindStoresNearbyResult>;
  view: View;
  onViewChange: (view: View) => void;
}>;

/** The stores of a range, as a list or on the map. */
export function Nearby({
  range,
  requestKey,
  result,
  view,
  onViewChange,
}: Props) {
  useEffect(() => rememberRange(range), [range]);

  const controls = (
    <ViewSwitch view={view} onChange={onViewChange} compact={view === "map"} />
  );

  return (
    <Deferred
      key={requestKey}
      promise={result}
      fallback={
        <>
          <ExploreHeading controls={controls} />
          <LoadingCards />
        </>
      }
    >
      {({ stores, hasMore }) =>
        view === "map" ? (
          <>
            {stores.length === 0 ? <NoStores /> : null}
            {hasMore ? <MoreStores /> : null}
            <StoreMap
              bounds={range.bounds}
              stores={stores}
              controls={controls}
            />
          </>
        ) : (
          <>
            <ExploreHeading
              controls={controls}
              count={hasMore ? null : stores.length}
            />
            {stores.length === 0 ? (
              <NoStores
                action={
                  <button
                    type="button"
                    onClick={() => onViewChange("map")}
                    className={buttonClass("primary")}
                  >
                    地図に戻る
                  </button>
                }
              />
            ) : null}
            <div className="space-y-3">
              {hasMore ? <MoreStores /> : null}
              <ol aria-label="周辺のお店" className="space-y-3">
                {stores.map((store, index) => (
                  <li key={store.id}>
                    <StoreCard store={store} featured={index === 0} />
                  </li>
                ))}
              </ol>
            </div>
          </>
        )
      }
    </Deferred>
  );
}

function NoStores({ action }: { action?: ReactNode }) {
  return (
    <ResultCard role="status" title="No places found" action={action}>
      地図を動かすか、条件を変えてみてください。
    </ResultCard>
  );
}

function MoreStores() {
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
