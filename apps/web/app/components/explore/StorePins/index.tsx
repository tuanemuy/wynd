"use client";

import {
  type ReactNode,
  type Ref,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { ShopIcon } from "@/components/ui/icons";
import { OptionRow } from "@/components/ui/OptionRow";
import { Sheet } from "@/components/ui/Sheet";
import { groupPins } from "../groupPins";
import { MapMarker } from "../MapMarker";
import {
  BY_PERSON,
  isByPerson,
  type MoveEvent,
  useCamera,
  useMap,
} from "../mapHandle";
import type { Location } from "../range";

export type PinnedStore = Readonly<{
  id: string;
  name: string;
  location: Location;
  /** The place of the store in the list. */
  number: number;
  /** Tells it apart from the ones at the same place. */
  caption: string;
}>;
type Pin = PinnedStore;
type Pins = readonly [Pin, ...Pin[]];

const GROUP_PADDING = 100;

/**
 * The stores on the map. Pins that would cover each other are one pin with
 * their count: it leads closer to them, or to a list where that does not help.
 */
export function StorePins({
  stores: pins,
  selectedId,
  fitRequest,
  onSelect,
  margin,
  bottomOf,
}: {
  stores: readonly PinnedStore[];
  selectedId: string | null;
  /** The map went back to its range when it changes. */
  fitRequest?: number;
  onSelect: (id: string) => void;
  /** What the selected pin keeps clear of. In pixels. */
  margin: Readonly<{ top: number; side: number; bottom: number }>;
  /** Where the free part of the map ends, in pixels from the top. */
  bottomOf: () => number;
}) {
  const { map } = useMap();
  const zoom = useCamera((shown) => Math.round(shown.getZoom() * 4) / 4);
  const [listed, setListed] = useState<Pins | null>(null);

  const selected = pins.find(({ id }) => id === selectedId);
  const groups = groupPins(
    pins.filter((pin) => pin !== selected),
    zoom,
  );

  // One list, so that a pin stays the same element when it is selected.
  const marks: readonly Pins[] = selected ? [...groups, [selected]] : groups;

  const selectedPin = useRef<HTMLButtonElement>(null);
  /** What the person chose the selected store with, unless it was elsewhere. */
  const chosenWith = useRef<"pin" | "list" | null>(null);

  const reveal = useEffectEvent((id: string) => {
    const pin = pins.find((shown) => shown.id === id);
    if (!pin) return;
    const { x, y } = map.project(pin.location);
    const { clientWidth } = map.getContainer();
    const offset = (value: number, min: number, max: number) =>
      value < min ? value - min : value > max ? value - max : 0;
    const by = [
      offset(x, margin.side, clientWidth - margin.side),
      offset(y, margin.top, bottomOf() - margin.bottom),
    ] satisfies [number, number];
    if (by.some((distance) => distance !== 0)) map.panBy(by);
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new request takes the map away from the pin
  useEffect(() => {
    const chosen = chosenWith.current;
    chosenWith.current = null;
    // The pin that opened the list can be gone, and the focus with it.
    if (chosen === "list") selectedPin.current?.focus({ preventScroll: true });
    if (selectedId === null) return;
    if (chosen !== null || !map.isMoving()) {
      reveal(selectedId);
      return;
    }
    // The map is on its way to the store. Where the person takes it then is not
    // to be changed.
    const onEnd = (event: MoveEvent) => {
      if (!isByPerson(event) && !map.dragPan.isActive()) reveal(selectedId);
    };
    map.once("moveend", onEnd);
    return () => {
      map.off("moveend", onEnd);
    };
  }, [selectedId, fitRequest, map]);

  const choose = (id: string, control: "pin" | "list") => {
    if (id !== selectedId) chosenWith.current = control;
    onSelect(id);
  };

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
      {marks.map((group) => (
        <MapMarker
          key={group[0].id}
          location={group[0].location}
          anchor="bottom"
          onTop={group[0] === selected}
        >
          {group.length === 1 ? (
            <StorePin
              pin={group[0]}
              selected={group[0] === selected}
              onSelect={(id) => choose(id, "pin")}
              ref={group[0] === selected ? selectedPin : undefined}
            />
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
          {listed?.map(({ id, name, caption }) => (
            <li key={id}>
              <OptionRow
                icon={ShopIcon}
                title={name}
                caption={caption}
                onSelect={() => {
                  setListed(null);
                  choose(id, "list");
                }}
              />
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

/** The look of a pin, whose tip is at the bottom of a box 44px high. */
export function PinShape({
  selected = false,
  children,
}: {
  selected?: boolean | undefined;
  children: ReactNode;
}) {
  const color = selected ? "bg-selected" : "bg-surface group-hover:bg-pale";
  return (
    <>
      <span
        className={`absolute top-[29px] size-3 rotate-45 rounded-[3px] ${color}`}
      />
      <span
        className={`relative flex h-9 items-center justify-center rounded-999 shadow-pin ${color} ${selected ? "min-w-32 px-4 text-surface" : "min-w-[38px] px-1.5 text-selected"}`}
      >
        {children}
      </span>
    </>
  );
}

/** The place of a store in the list, and its name while it is selected. */
export function PinLabel({ number, name }: { number: number; name?: string }) {
  return (
    <>
      <span className="font-latin font-semibold tracking-latin">
        {String(number).padStart(2, "0")}
      </span>
      {name === undefined ? null : (
        <span className="ml-1.5 max-w-40 truncate">{name}</span>
      )}
    </>
  );
}

function StorePin({
  pin: { id, name, number },
  selected,
  onSelect,
  ref,
}: {
  pin: Pin;
  selected: boolean;
  onSelect: (id: string) => void;
  ref: Ref<HTMLButtonElement> | undefined;
}) {
  return (
    <PinButton
      ref={ref}
      name={name}
      selected={selected}
      onClick={() => onSelect(id)}
    >
      <PinLabel number={number} {...(selected ? { name } : {})} />
    </PinButton>
  );
}

function PinButton({
  name,
  selected,
  onClick,
  children,
  ref,
}: {
  name: string;
  /** Absent for a pin that is not one store. */
  selected?: boolean;
  onClick: () => void;
  children: ReactNode;
  ref?: Ref<HTMLButtonElement> | undefined;
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={name}
      aria-pressed={selected}
      onClick={onClick}
      className="group relative flex h-11 min-w-11 justify-center rounded-999 text-pin whitespace-nowrap active:opacity-70"
    >
      <PinShape selected={selected}>{children}</PinShape>
    </button>
  );
}
