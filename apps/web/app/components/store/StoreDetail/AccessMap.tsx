"use client";

import { MapPreview } from "@/components/explore/MapPreview";
import { type Location, rangeOver } from "@/components/explore/range";
import { PinLabel, PinShape } from "@/components/explore/StorePins";

/** Half of a pin, so that it is the pin that is in the middle, not its tip. */
const PIN_OFFSET = 28;

/** Where the store is, for a page without a photo. */
export function AccessMap({
  name,
  location,
}: {
  name: string;
  location: Location;
}) {
  return (
    <MapPreview
      range={rangeOver([location])}
      covered={{ top: 2 * PIN_OFFSET, side: 0, bottom: 0 }}
      className="h-[154px] rounded-20"
    >
      <span
        className="absolute bottom-1/2 left-1/2 flex h-11 -translate-x-1/2 justify-center text-pin whitespace-nowrap"
        style={{ marginBottom: -PIN_OFFSET }}
      >
        <PinShape selected>
          <PinLabel number={1} name={name} />
        </PinShape>
      </span>
    </MapPreview>
  );
}
