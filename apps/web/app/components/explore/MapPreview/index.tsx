"use client";

import { type ComponentProps, type ReactNode, useState } from "react";
import { useCurrentLocation } from "../currentLocation";
import { MapLayer } from "../MapLayer";
import type { MapHandle } from "../mapHandle";
import type { Range } from "../range";

/**
 * A strip of the map around the center of the range, or all of Japan. Left out
 * where no map can be drawn.
 */
export function MapPreview({
  range,
  covered,
  className = "h-[125px] rounded-16",
  children,
}: {
  range: Range | null;
  covered?: ComponentProps<typeof MapLayer>["covered"];
  /** The height and the corners. */
  className?: string;
  /** On top of the map. */
  children?: ReactNode;
}) {
  const location = useCurrentLocation();
  const [handle, setHandle] = useState<MapHandle | null>(null);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <div
      aria-hidden="true"
      inert
      className={`relative overflow-hidden bg-pale ${className}`}
    >
      <MapLayer
        range={range}
        {...(covered ? { covered } : {})}
        location={location}
        interactive={false}
        handle={handle}
        onHandle={setHandle}
        onFail={() => setFailed(true)}
      />
      {children}
    </div>
  );
}
