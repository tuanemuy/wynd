"use client";

import type { NearbyStore } from "@repo/core/application/store/findStoresNearby";
import { type ReactNode, useRef, useState } from "react";
import { summaryOf } from "@/components/store/category";
import { displayDistance } from "@/components/store/distance";
import { StoreCard } from "@/components/store/StoreCard";
import { Deferred } from "@/components/ui/Deferred";
import { SpinnerIcon } from "@/components/ui/icons";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { useCurrentLocation } from "../currentLocation";
import { LocateButton } from "../LocateButton";
import { ChooseLocation, FindingLocation } from "../LocationCards";
import { MapLayer } from "../MapLayer";
import { MapContext, type MapHandle } from "../mapHandle";
import { type NearbyStores, useNearbySaves } from "../nearbySaves";
import { useKept, usePinPress } from "../pinPress";
import type { Location, Range } from "../range";
import { ScaleBar } from "../ScaleBar";
import { MoreStores, NoStores } from "../StoreCards";
import { type PinnedStore, StorePins } from "../StorePins";
import type { Shown } from "../shown";

/** What covers the map, with room for a pin, which stands on its location. */
const COVERED = { top: 128, side: 24, bottom: 184 };
/** With the chosen categories below the search bar. */
const COVERED_WITH_CHIPS = { ...COVERED, top: 178 };

/** Clear of the search bar and what is below it. */
const PIN_MARGIN = { top: 180, side: 90, bottom: 24 };

const pinOf = (
  { id, name, location, category, distanceMeters }: NearbyStore,
  index: number,
): PinnedStore => ({
  id,
  name,
  location,
  number: index + 1,
  caption: summaryOf(category, displayDistance(distanceMeters)),
});

/**
 * The nearby screen on the map. The map stays the same one while a range is
 * looked for, loads, and changes.
 */
export function MapView({
  shown,
  filtered,
  viewSwitch,
  toast,
  fitRequest,
  visit,
  selectedId,
  onSelect,
  onMoveStart,
  onRangeMove,
  onLocateStart,
  onLocate,
  onLocateFail,
  onClearFilter,
  onSearch,
  onFail,
}: {
  shown: Shown;
  filtered: boolean;
  viewSwitch: ReactNode;
  toast: ReactNode;
  /** Fits the range into the map again when it changes. */
  fitRequest: number;
  /** Counts the places that the app led the map to. */
  visit: number;
  /** The store whose card is shown. */
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** The person starts to move the map. */
  onMoveStart: () => void;
  /** The person moved the map to this range. */
  onRangeMove: (range: Range) => void;
  onLocateStart: () => void;
  onLocate: (location: Location) => void;
  onLocateFail: () => void;
  onClearFilter: () => void;
  onSearch: () => void;
  onFail: () => void;
}) {
  const location = useCurrentLocation();
  const [handle, setHandle] = useState<MapHandle | null>(null);
  const [moves, setMoves] = useState(0);
  const bottom = useRef<HTMLDivElement>(null);

  // The browser sends the moves of a finger to what it came down on, and its
  // click to what is there in the end. The pins stay until both are over.
  const isPinPressed = usePinPress(handle?.map);
  const shownBelow = useKept(shown, isPinPressed);

  const slot = () => {
    switch (shownBelow.kind) {
      case "finding":
        return <FindingLocation />;
      case "unavailable":
        return <ChooseLocation onSearch={onSearch} />;
      case "stores":
        return (
          <Deferred
            key={shownBelow.placeKey}
            promise={shownBelow.result}
            animated={false}
            fallback={null}
          >
            {(result) => (
              <Kept value={result} isKept={isPinPressed}>
                {(result) =>
                  result === null ? (
                    <LoadFailure onRetry={shownBelow.onRetry} />
                  ) : (
                    <>
                      {handle ? (
                        <StorePins
                          stores={result.stores.map(pinOf)}
                          margin={PIN_MARGIN}
                          selectedId={selectedId}
                          fitRequest={fitRequest}
                          onSelect={onSelect}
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
                  )
                }
              </Kept>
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
          covered={filtered ? COVERED_WITH_CHIPS : COVERED}
          location={location}
          handle={handle}
          onHandle={setHandle}
          onMoveStart={() => {
            setMoves((count) => count + 1);
            onMoveStart();
          }}
          onRangeMove={onRangeMove}
          onTap={() => onSelect(null)}
          onFail={onFail}
        />
        {shown.range === null ? null : (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-linear-to-b from-surface/80 to-transparent" />
        )}
      </section>
      <div
        className={`pointer-events-none relative flex min-h-button justify-center ${filtered ? "mt-4" : "mt-[33px]"}`}
      >
        {shown.range ? (
          <Deferred
            key={shown.requestKey}
            promise={shown.result}
            animated={false}
            fallback={<Loading />}
          >
            {() => null}
          </Deferred>
        ) : null}
      </div>
      <div
        ref={bottom}
        className="pointer-events-none fixed inset-x-0 bottom-map-card z-10 mx-auto max-w-[480px] px-5"
      >
        <div className="mb-[21px]">{toast}</div>
        {shown.kind === "finding" ? null : (
          <div className="flex items-center gap-[15px]">
            {shown.range === null ? null : (
              <div className="pointer-events-auto">{viewSwitch}</div>
            )}
            {handle && shown.range ? <ScaleBar /> : null}
            <div className="ml-auto">
              <LocateButton
                shownKey={`${visit}/${fitRequest}/${moves}`}
                onStart={onLocateStart}
                onLocate={onLocate}
                onFail={onLocateFail}
              />
            </div>
          </div>
        )}
        {/* Without a card the buttons end 50 px above the navigation. */}
        <div className="pointer-events-auto mt-4 not-has-[>:not(dialog)]:mt-[18px]">
          {slot()}
        </div>
      </div>
    </MapContext>
  );
}

function Kept<T>({
  value,
  isKept,
  children,
}: {
  value: T;
  isKept: boolean;
  children: (value: T) => ReactNode;
}) {
  return children(useKept(value, isKept));
}

function Below({
  result: { stores, hasMore, savedIds },
  selectedId,
  filtered,
  onClearFilter,
}: {
  result: NearbyStores;
  selectedId: string | null;
  filtered: boolean;
  onClearFilter: () => void;
}) {
  const saveOf = useNearbySaves(savedIds);
  const selected = stores.findIndex(({ id }) => id === selectedId);
  const store = stores[selected];
  if (store) {
    return (
      <StoreCard
        store={store}
        save={saveOf(store.id)}
        look={selected === 0 && !filtered ? "featured" : "compact"}
      />
    );
  }
  if (stores.length === 0) {
    return (
      <div className={filtered ? "mt-14" : ""}>
        <NoStores filtered={filtered} onClearFilter={onClearFilter} />
      </div>
    );
  }
  return hasMore ? <MoreStores /> : null;
}

function Loading() {
  return (
    <p
      role="status"
      className="flex h-11 items-center gap-2 rounded-999 bg-surface px-5 text-control shadow-raised"
    >
      <SpinnerIcon size={16} className="animate-spin" />
      読み込み中
    </p>
  );
}
