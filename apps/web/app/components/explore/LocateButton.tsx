"use client";

import { useEffect, useRef, useState } from "react";
import { circleButtonClass } from "@/components/ui/CircleButton";
import { LocateIcon, SpinnerIcon } from "@/components/ui/icons";
import { Toast } from "@/components/ui/Toast";
import { locate } from "./currentLocation";
import type { Location } from "./range";

/** Goes back to where the device is. */
export function LocateButton({
  onLocate,
}: {
  onLocate: (location: Location) => void;
}) {
  const [state, setState] = useState<"idle" | "locating" | "failed">("idle");
  const stop = useRef<() => void>(null);
  useEffect(() => () => stop.current?.(), []);

  const start = () => {
    if (state === "locating") return;
    setState("locating");
    stop.current = locate({
      onFound: (location) => {
        setState("idle");
        onLocate(location);
      },
      onFail: () => {
        // A late answer would move the map away from what is looked at now.
        stop.current?.();
        setState("failed");
      },
    });
  };

  return (
    <>
      <button
        type="button"
        aria-label="現在地に戻る"
        aria-busy={state === "locating"}
        onClick={start}
        className={`${circleButtonClass} pointer-events-auto shrink-0 shadow-raised`}
      >
        {state === "locating" ? (
          <SpinnerIcon size={22} className="animate-spin" />
        ) : (
          <LocateIcon />
        )}
      </button>
      <Toast
        message={
          state === "failed"
            ? "現在地が使えません。端末の設定で位置情報を許可してください。"
            : null
        }
        onAction={() => setState("idle")}
      />
    </>
  );
}
