"use client";

import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { readLastRange } from "@/components/explore/lastRange";
import { MapPreview } from "@/components/explore/MapPreview";
import type { Range } from "@/components/explore/range";
import { buttonClass } from "@/components/ui/Button";
import { ResultCard } from "@/components/ui/ResultCard";

/** Leads on to the nearby stores, below a map of where the user looked last. */
export function StoreUnavailable() {
  const [range, setRange] = useState<Range | null>(null);
  useEffect(() => setRange(readLastRange()), []);
  return (
    <div className="space-y-3">
      <MapPreview range={range} />
      <ResultCard
        title="No places found"
        action={
          <Link to="/" className={buttonClass("primary")}>
            周辺のお店を探す
          </Link>
        }
      >
        掲載が終了したか、リンクが無効です。
      </ResultCard>
    </div>
  );
}
