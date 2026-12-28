"use client";

import type { FindStoresNearbyResult } from "@repo/core/application/store/findStoresNearby";
import { type ReactNode, useState } from "react";
import { StoreCard } from "@/components/store/StoreCard";
import { Deferred } from "@/components/ui/Deferred";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { LoadingCards } from "@/components/ui/LoadingCard";
import { useCurrentLocation } from "../currentLocation";
import { ExploreHeading } from "../ExploreHeading";
import { MapLayer } from "../MapLayer";
import type { MapHandle } from "../mapHandle";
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
  shown: Extract<Shown, { kind: "stores" | "failed" }>;
  /** Where the range is. */
  place: string;
  filtered: boolean;
  viewSwitch: ReactNode;
  notice: ReactNode;
  chips: ReactNode;
  onClearFilter: () => void;
  onShowMap: () => void;
}) {
  if (shown.kind === "failed") {
    return (
      <>
        <ExploreHeading text={place} controls={viewSwitch} />
        {chips}
        <div className="mt-16">
          <LoadFailure onRetry={shown.onRetry} />
        </div>
      </>
    );
  }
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
      {(result) => (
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
      )}
    </Deferred>
  );
}

const ORDER = "中心から近い順";

function Stores({
  result: { stores, hasMore },
  range,
  filtered,
  onClearFilter,
  onShowMap,
}: {
  result: FindStoresNearbyResult;
  range: Range;
  filtered: boolean;
  onClearFilter: () => void;
  onShowMap: () => void;
}) {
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
        className={filtered ? "space-y-4" : "space-y-3"}
      >
        {stores.map((store, index) => (
          <li key={store.id}>
            <StoreCard
              store={store}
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

/** Where the center of the range is. Left out where no map can be drawn. */
function MapPreview({ range }: { range: Range }) {
  const location = useCurrentLocation();
  const [handle, setHandle] = useState<MapHandle | null>(null);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <div
      aria-hidden="true"
      inert
      className="h-[125px] overflow-hidden rounded-20 bg-pale"
    >
      <MapLayer
        range={range}
        location={location}
        interactive={false}
        handle={handle}
        onHandle={setHandle}
        onFail={() => setFailed(true)}
      />
    </div>
  );
}
