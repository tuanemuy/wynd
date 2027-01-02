"use client";

import { useEffect, useRef, useState } from "react";
import { circleButtonClass } from "@/components/ui/CircleButton";
import { LocateIcon, SpinnerIcon } from "@/components/ui/icons";
import { locate } from "./currentLocation";
import type { Location } from "./range";

/** Goes back to where the device is. */
export function LocateButton({
  shownKey,
  onStart,
  onLocate,
  onFail,
}: {
  /**
   * Changes when the map is led elsewhere or the person starts to move it. The
   * location is not waited for past that.
   */
  shownKey: string;
  onStart: () => void;
  onLocate: (location: Location) => void;
  onFail: () => void;
}) {
  const [locating, setLocating] = useState(false);
  const stop = useRef<() => void>(null);
  // A late answer would move the map away from what is looked at now.
  // biome-ignore lint/correctness/useExhaustiveDependencies: another place ends the wait
  useEffect(
    () => () => {
      stop.current?.();
      setLocating(false);
    },
    [shownKey],
  );

  const start = () => {
    if (locating) return;
    setLocating(true);
    onStart();
    stop.current = locate({
      onFound: (location) => {
        setLocating(false);
        onLocate(location);
      },
      onFail: () => {
        stop.current?.();
        setLocating(false);
        onFail();
      },
    });
  };

  return (
    <button
      type="button"
      aria-label="現在地に戻る"
      aria-busy={locating}
      onClick={start}
      className={`${circleButtonClass} pointer-events-auto shrink-0 shadow-raised`}
    >
      {locating ? (
        <SpinnerIcon size={22} className="animate-spin" />
      ) : (
        <LocateIcon />
      )}
    </button>
  );
}
