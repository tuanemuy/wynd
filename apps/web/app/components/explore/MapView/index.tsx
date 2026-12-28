"use client";

import type { FindStoresNearbyResult } from "@repo/core/application/store/findStoresNearby";
import { type ReactNode, useRef, useState } from "react";
import { StoreCard } from "@/components/store/StoreCard";
import { Deferred } from "@/components/ui/Deferred";
import { SpinnerIcon } from "@/components/ui/icons";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { useCurrentLocation } from "../currentLocation";
import { LocateButton } from "../LocateButton";
import { ChooseLocation, FindingLocation } from "../LocationCards";
import { MapLayer } from "../MapLayer";
import { MapContext, type MapHandle } from "../mapHandle";
import { type Range, rangeAround } from "../range";
import { ScaleBar } from "../ScaleBar";
import { MoreStores, NoStores } from "../StoreCards";
import { StorePins } from "../StorePins";
import type { Shown } from "../shown";

/**
 * The nearby screen on the map. The map stays the same one while a range is
 * looked for, loads, and changes.
 */
export function MapView({
  shown,
  filtered,
  viewSwitch,
  onRangeChange,
  onClearFilter,
  onSearch,
  onFail,
}: {
  shown: Shown;
  filtered: boolean;
  viewSwitch: ReactNode;
  onRangeChange: (range: Range) => void;
  onClearFilter: () => void;
  onSearch: () => void;
  onFail: () => void;
}) {
  const location = useCurrentLocation();
  const [handle, setHandle] = useState<MapHandle | null>(null);
  const [moved, setMoved] = useState<Range | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fitRequest, setFitRequest] = useState(0);
  const bottom = useRef<HTMLDivElement>(null);

  const slot = () => {
    switch (shown.kind) {
      case "finding":
        return <FindingLocation />;
      case "unavailable":
        return <ChooseLocation onSearch={onSearch} />;
      case "failed":
        return <LoadFailure onRetry={shown.onRetry} />;
      case "stores":
        return (
          <Deferred
            key={shown.requestKey}
            promise={shown.result}
            fallback={null}
          >
            {(result) => (
              <>
                {handle ? (
                  <StorePins
                    stores={result.stores}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    bottomOf={() =>
                      bottom.current?.getBoundingClientRect().top ?? 0
                    }
                  />
                ) : null}
                <Below
                  result={result}
                  selectedId={selectedId}
                  filtered={filtered}
                  onClearFilter={onClearFilter}
                />
              </>
            )}
          </Deferred>
        );
    }
  };

  return (
    <MapContext value={handle}>
      <section aria-label="地図のお店" className="fixed inset-0">
        <MapLayer
          range={shown.range}
          fitRequest={fitRequest}
          location={location}
          handle={handle}
          onHandle={setHandle}
          onMove={setMoved}
          onTap={() => setSelectedId(null)}
          onFail={onFail}
        />
        {shown.range === null ? null : (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-linear-to-b from-surface/80 to-transparent" />
        )}
      </section>
      <div className="relative mt-4 flex min-h-button justify-center">
        {moved ? (
          <button
            type="button"
            onClick={() => onRangeChange(moved)}
            className="pointer-events-auto min-h-button w-[182px] rounded-control bg-dock text-surface shadow-raised hover:bg-selected active:opacity-70"
          >
            ここを中心に
          </button>
        ) : shown.kind === "stores" ? (
          <Deferred
            key={shown.requestKey}
            promise={shown.result}
            fallback={<Loading />}
          >
            {() => null}
          </Deferred>
        ) : null}
      </div>
      <div
        ref={bottom}
        className="pointer-events-none fixed inset-x-0 bottom-above-nav z-10 mx-auto max-w-[480px] px-5"
      >
        {shown.kind === "finding" ? null : (
          <div className="flex items-center gap-4">
            {shown.range === null ? null : (
              <div className="pointer-events-auto">{viewSwitch}</div>
            )}
            {handle && shown.range ? <ScaleBar /> : null}
            <div className="ml-auto">
              <LocateButton
                onLocate={(found) => {
                  onRangeChange(rangeAround(found));
                  setFitRequest((request) => request + 1);
                }}
              />
            </div>
          </div>
        )}
        <div className="pointer-events-auto mt-4 empty:hidden">{slot()}</div>
      </div>
    </MapContext>
  );
}

function Below({
  result: { stores, hasMore },
  selectedId,
  filtered,
  onClearFilter,
}: {
  result: FindStoresNearbyResult;
  selectedId: string | null;
  filtered: boolean;
  onClearFilter: () => void;
}) {
  const selected = stores.findIndex(({ id }) => id === selectedId);
  const store = stores[selected];
  if (store) {
    return (
      <StoreCard
        store={store}
        look={selected === 0 && !filtered ? "featured" : "compact"}
      />
    );
  }
  if (stores.length === 0) {
    return <NoStores filtered={filtered} onClearFilter={onClearFilter} />;
  }
  return hasMore ? <MoreStores /> : null;
}

function Loading() {
  return (
    <p
      role="status"
      className="flex h-11 items-center gap-2 rounded-999 bg-surface px-5 text-control shadow-raised"
    >
      <SpinnerIcon className="animate-spin" />
      読み込み中
    </p>
  );
}
