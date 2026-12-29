"use client";

import { type ReactNode, useEffect, useState } from "react";
import { readLastRange } from "@/components/explore/lastRange";
import { MapPreview } from "@/components/explore/MapPreview";
import type { Range } from "@/components/explore/range";
import { CafeIcon, FoodIcon, ShoppingIcon } from "@/components/ui/icons";
import { ResultCard } from "@/components/ui/ResultCard";

const TILES = [
  { icon: CafeIcon, position: "left-[54.5px] top-[38.5px]" },
  { icon: FoodIcon, position: "left-[145.5px] top-[14.5px]" },
  { icon: ShoppingIcon, position: "left-[235.5px] top-[44.5px]" },
];

/** Says that the user has no saves or visits yet, below where they looked. */
export function NoRecords({
  title,
  action,
  children,
}: {
  title: string;
  action: ReactNode;
  children: ReactNode;
}) {
  const [range, setRange] = useState<Range | null>(null);
  useEffect(() => setRange(readLastRange()), []);
  return (
    <div className="space-y-3">
      <MapPreview range={range}>
        {TILES.map(({ icon: TileIcon, position }) => (
          <span
            key={position}
            className={`absolute flex size-[59px] items-center justify-center rounded-16 border-[3px] border-surface bg-pale ${position}`}
          >
            <TileIcon size={24} />
          </span>
        ))}
      </MapPreview>
      <ResultCard role="status" title={title} action={action}>
        {children}
      </ResultCard>
    </div>
  );
}
