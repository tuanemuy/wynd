"use client";

import type { NearbyStore } from "@repo/core/application/store/findStoresNearby";
import { useEffect, useEffectEvent, useState } from "react";
import { summaryOf } from "@/components/store/category";
import { displayDistance } from "@/components/store/distance";
import { ShopIcon } from "@/components/ui/icons";
import { OptionRow } from "@/components/ui/OptionRow";
import { Sheet } from "@/components/ui/Sheet";
import { groupPins } from "../groupPins";
import { MapMarker } from "../MapMarker";
import { BY_PERSON, useCamera, useMap } from "../mapHandle";

type Pin = Readonly<{
  store: NearbyStore;
  location: NearbyStore["location"];
  /** The place of the store in the list. */
  number: number;
}>;
type Pins = readonly [Pin, ...Pin[]];

/** What the selected pin keeps clear of. In pixels. */
const MARGIN = { top: 180, side: 90, bottom: 24 };
const GROUP_PADDING = 100;

/**
 * The stores on the map. Pins that would cover each other are one pin with
 * their count: it leads closer to them, or to a list where that does not help.
 */
export function StorePins({
  stores,
  selectedId,
  onSelect,
  bottomOf,
}: {
  stores: readonly NearbyStore[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Where the free part of the map ends, in pixels from the top. */
  bottomOf: () => number;
}) {
  const { map } = useMap();
  const zoom = useCamera((shown) => Math.round(shown.getZoom() * 4) / 4);
  const [listed, setListed] = useState<Pins | null>(null);

  const pins: Pin[] = stores.map((store, index) => ({
    store,
    location: store.location,
    number: index + 1,
  }));
  const selected = pins.find(({ store }) => store.id === selectedId);
  const groups = groupPins(
    pins.filter((pin) => pin !== selected),
    zoom,
  );

  const reveal = useEffectEvent((id: string) => {
    const pin = pins.find(({ store }) => store.id === id);
    if (!pin) return;
    const { x, y } = map.project(pin.location);
    const { clientWidth } = map.getContainer();
    const offset = (value: number, min: number, max: number) =>
      value < min ? value - min : value > max ? value - max : 0;
    const by = [
      offset(x, MARGIN.side, clientWidth - MARGIN.side),
      offset(y, MARGIN.top, bottomOf() - MARGIN.bottom),
    ] satisfies [number, number];
    if (by.some((distance) => distance !== 0)) map.panBy(by);
  });
  useEffect(() => {
    if (selectedId !== null) reveal(selectedId);
  }, [selectedId]);

  const open = (group: Pins) => {
    if (groupPins(group, map.getMaxZoom()).length === 1) {
      setListed(group);
      return;
    }
    const lats = group.map(({ location }) => location.lat);
    const lngs = group.map(({ location }) => location.lng);
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: GROUP_PADDING },
      BY_PERSON,
    );
  };

  return (
    <>
      {selected ? (
        <MapMarker
          key={selected.store.id}
          location={selected.location}
          anchor="bottom"
          onTop
        >
          <StorePin pin={selected} selected onSelect={onSelect} />
        </MapMarker>
      ) : null}
      {groups.map((group) => (
        <MapMarker
          key={group[0].store.id}
          location={group[0].location}
          anchor="bottom"
        >
          {group.length === 1 ? (
            <StorePin pin={group[0]} onSelect={onSelect} />
          ) : (
            <PinButton
              name={`お店${group.length}件`}
              onClick={() => open(group)}
            >
              {group.length}件
            </PinButton>
          )}
        </MapMarker>
      ))}
      <Sheet
        open={listed !== null}
        title="この場所のお店"
        onClose={() => setListed(null)}
      >
        <ul className="mt-3 space-y-2">
          {listed?.map(({ store }) => (
            <li key={store.id}>
              <OptionRow
                icon={ShopIcon}
                title={store.name}
                caption={summaryOf(
                  store.category,
                  displayDistance(store.distanceMeters),
                )}
                onSelect={() => {
                  setListed(null);
                  onSelect(store.id);
                }}
              />
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

function StorePin({
  pin: { store, number },
  selected = false,
  onSelect,
}: {
  pin: Pin;
  selected?: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <PinButton
      name={store.name}
      selected={selected}
      onClick={() => onSelect(store.id)}
    >
      <span className="font-latin">{String(number).padStart(2, "0")}</span>
      {selected ? (
        <span className="ml-1.5 max-w-40 truncate">{store.name}</span>
      ) : null}
    </PinButton>
  );
}

function PinButton({
  name,
  selected,
  onClick,
  children,
}: {
  name: string;
  /** Absent for a pin that is not one store. */
  selected?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const color = selected ? "bg-selected" : "bg-surface group-hover:bg-pale";
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={selected}
      onClick={onClick}
      className="group relative flex min-h-11 min-w-11 items-center justify-center rounded-999 pb-1.5 text-control whitespace-nowrap drop-shadow-pin active:opacity-70"
    >
      <span
        className={`absolute bottom-0.5 size-2.5 rotate-45 rounded-[2px] ${color}`}
      />
      <span
        className={`relative flex min-w-[38px] items-center justify-center rounded-999 ${color} ${selected ? "h-9 px-6 text-surface" : "h-[38px] px-1.5"}`}
      >
        {children}
      </span>
    </button>
  );
}
