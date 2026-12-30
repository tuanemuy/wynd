"use client";

import { useState } from "react";
import { LocationDot } from "@/components/explore/LocationDot";
import { MapLayer } from "@/components/explore/MapLayer";
import {
  MapContext,
  type MapHandle,
  useCamera,
} from "@/components/explore/mapHandle";
import type { Range } from "@/components/explore/range";
import { metersPerPixel } from "@/components/explore/scale";

/** The circle that is fitted into the map keeps this away from its edges. */
const COVERED = { top: 20, side: 20, bottom: 20 };

/** The map that is moved until the area to survey is in its middle. */
export function SurveyMap({
  range,
  fitRequest,
  radiusMeters,
  onMove,
}: {
  range: Range | null;
  /** Fits the range again when it changes. */
  fitRequest: number;
  /** Of the circle in the middle. */
  radiusMeters: number;
  onMove: (shown: Range | null) => void;
}) {
  const [handle, setHandle] = useState<MapHandle | null>(null);
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <p
        role="status"
        className="flex h-[200px] items-center justify-center rounded-16 bg-pale text-control text-muted"
      >
        地図を表示できません。
      </p>
    );
  }
  return (
    <section
      aria-label="調査する範囲の地図"
      className="relative h-[200px] overflow-hidden rounded-16 bg-pale"
    >
      <MapLayer
        range={range}
        fitRequest={fitRequest}
        covered={COVERED}
        // The dot in the middle is the center, wherever the device is.
        location={null}
        handle={handle}
        onHandle={setHandle}
        onMove={onMove}
        onFail={() => setFailed(true)}
      />
      {handle ? (
        <MapContext value={handle}>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <Circle radiusMeters={radiusMeters} />
            <div className="absolute flex">
              <LocationDot />
            </div>
          </div>
        </MapContext>
      ) : null}
    </section>
  );
}

function Circle({ radiusMeters }: { radiusMeters: number }) {
  const diameter = useCamera((map) =>
    Math.round(
      (2 * radiusMeters) / metersPerPixel(map.getCenter().lat, map.getZoom()),
    ),
  );
  return (
    <div
      className="shrink-0 rounded-999 border-field border-dock/65 bg-dock/12 bg-clip-padding"
      style={{ width: diameter, height: diameter }}
    />
  );
}
