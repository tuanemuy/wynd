"use client";

import { type ReactNode, useRef, useState } from "react";
import { useCurrentLocation } from "@/components/explore/currentLocation";
import { LocateButton } from "@/components/explore/LocateButton";
import { MapLayer } from "@/components/explore/MapLayer";
import { MapContext, type MapHandle } from "@/components/explore/mapHandle";
import {
  type Location,
  type Range,
  rangeAround,
  rangeOver,
} from "@/components/explore/range";
import { type PinnedStore, StorePins } from "@/components/explore/StorePins";
import {
  type NumberedSave,
  type ShownSaves,
  savedSummaryOf,
  titleOf,
} from "../display";

const PIN_MARGIN = { top: 64, side: 80, bottom: 16 };

/** The saves with a known place, and the one that is selected. */
export function SavesMap({
  saves,
  locations,
  onFail,
  onLocateStart,
  onLocateFail,
  empty,
  children,
}: ShownSaves & {
  onFail: () => void;
  onLocateStart: () => void;
  onLocateFail: () => void;
  /** Says that there are no saves. */
  empty: ReactNode;
  /** Draws the selected save. */
  children: (save: NumberedSave) => ReactNode;
}) {
  const here = useCurrentLocation();
  const [handle, setHandle] = useState<MapHandle | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [located, setLocated] = useState<Range | null>(null);
  const [fitRequest, setFitRequest] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  const pins = saves.flatMap(({ storeId, store, number }): PinnedStore[] =>
    store.location === null
      ? []
      : [
          {
            id: storeId,
            name: titleOf(store),
            location: store.location,
            number,
            caption: savedSummaryOf(store),
          },
        ],
  );
  // A later change of the saves leaves the map where the person looks.
  const [opened] = useState(() => {
    const pinned = pins.map(({ location }) => location);
    const shown = isFilled(pinned) ? pinned : locations;
    return isFilled(shown) ? rangeOver(shown) : null;
  });
  const shownId = pins.some(({ id }) => id === selectedId)
    ? selectedId
    : (pins[0]?.id ?? null);
  const selected = saves.find(({ storeId }) => storeId === shownId);

  return (
    <div className="flex min-h-[calc(100dvh-var(--spacing-nav-clearance)-132px)] flex-col gap-3">
      <MapContext value={handle}>
        <section
          ref={box}
          aria-label="保存したお店の地図"
          className="relative min-h-60 grow overflow-hidden rounded-20 bg-pale"
        >
          <div className="absolute inset-0">
            <MapLayer
              range={located ?? opened}
              fitRequest={fitRequest}
              location={here}
              handle={handle}
              onHandle={setHandle}
              onFail={onFail}
            />
          </div>
          {handle ? (
            <StorePins
              stores={pins}
              selectedId={shownId}
              onSelect={setSelectedId}
              margin={PIN_MARGIN}
              bottomOf={() => box.current?.clientHeight ?? 0}
            />
          ) : null}
          <div className="absolute right-4 bottom-[15px]">
            <LocateButton
              shownKey={String(fitRequest)}
              onStart={onLocateStart}
              onFail={onLocateFail}
              onLocate={(found) => {
                setLocated(rangeAround(found));
                setFitRequest((request) => request + 1);
              }}
            />
          </div>
        </section>
      </MapContext>
      {selected ? (
        children(selected)
      ) : saves.length === 0 ? (
        empty
      ) : (
        <p
          role="status"
          className="rounded-20 bg-surface p-4 text-meta font-normal text-muted"
        >
          場所のわかるお店がありません。一覧ですべてのお店を見られます。
        </p>
      )}
    </div>
  );
}

const isFilled = (
  locations: readonly Location[],
): locations is readonly [Location, ...Location[]] => locations.length > 0;
