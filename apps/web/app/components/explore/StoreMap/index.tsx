"use client";

import type { NearbyStore } from "@repo/core/application/store/findStoresNearby";
import { type ReactNode, useState } from "react";
import { StoreCard } from "@/components/store/StoreCard";
import { positionIn, type Range } from "../range";

/**
 * The stores as pins, each where it is in the range. There is no map under them
 * yet, so the pins are placed by themselves.
 */
export function StoreMap({
  bounds,
  stores,
  controls,
}: {
  bounds: Range["bounds"];
  stores: readonly NearbyStore[];
  /** Sits above the card of the selected store. */
  controls: ReactNode;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = stores.find(({ id }) => id === selectedId);

  return (
    <>
      <ul
        aria-label="地図のお店"
        className="absolute inset-x-12 top-20 bottom-[340px]"
      >
        {stores.map((store, index) => {
          const { x, y } = positionIn(bounds, store.location);
          return (
            <li
              key={store.id}
              className={`absolute ${store.id === selectedId ? "z-10" : ""}`}
              style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
            >
              <Pin
                number={index + 1}
                name={store.name}
                selected={store.id === selectedId}
                onSelect={() => setSelectedId(store.id)}
              />
            </li>
          );
        })}
      </ul>
      <div className="fixed inset-x-0 bottom-above-nav z-10 mx-auto max-w-[480px] space-y-4 px-5">
        {controls}
        {selected ? <StoreCard store={selected} featured /> : null}
      </div>
    </>
  );
}

function Pin({
  number,
  name,
  selected,
  onSelect,
}: {
  number: number;
  name: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const label = String(number).padStart(2, "0");
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={selected}
      onClick={onSelect}
      className={`flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-999 text-control whitespace-nowrap shadow-raised active:opacity-70 ${selected ? "h-11 bg-selected px-5 text-surface" : "size-11 bg-surface hover:bg-pale"}`}
    >
      <span className="font-latin">{label}</span>
      {selected ? (
        <span className="ml-1.5 max-w-40 truncate">{name}</span>
      ) : null}
    </button>
  );
}
