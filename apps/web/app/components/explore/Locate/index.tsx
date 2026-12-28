"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { LocationIcon } from "@/components/ui/icons";
import { ResultCard } from "@/components/ui/ResultCard";
import { readLastRange } from "../lastRange";
import { type Range, rangeAround } from "../range";

const LOCATION_TIMEOUT_MS = 10_000;
/** Covers a permission prompt that is closed without an answer. */
const ANSWER_TIMEOUT_MS = 20_000;

/**
 * Finds the range to open with: around the location of the device, or else the
 * one shown last on it. Asks for another try when there is neither.
 */
export function Locate({ onLocate }: { onLocate: (range: Range) => void }) {
  const [attempt, setAttempt] = useState(1);
  const [failedAttempt, setFailedAttempt] = useState(0);

  const show = useEffectEvent(onLocate);

  useEffect(() => {
    let active = true;
    const fail = () => {
      if (!active) return;
      const last = readLastRange();
      if (last) show(last);
      else setFailedAttempt(attempt);
    };
    const timer = setTimeout(fail, ANSWER_TIMEOUT_MS);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        clearTimeout(timer);
        if (active) {
          show(rangeAround({ lat: coords.latitude, lng: coords.longitude }));
        }
      },
      () => {
        clearTimeout(timer);
        fail();
      },
      { timeout: LOCATION_TIMEOUT_MS },
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [attempt]);

  return (
    // Where the map leaves room for it.
    <div className="fixed inset-x-0 bottom-above-nav mx-auto max-w-[480px] px-5">
      {failedAttempt === attempt ? (
        <ResultCard
          role="alert"
          title="Choose a location"
          action={
            <button
              type="button"
              onClick={() => setAttempt(attempt + 1)}
              className={buttonClass("primary")}
            >
              現在地を使う
            </button>
          }
        >
          現在地が使えません。端末の設定で位置情報を許可してからお試しください。
        </ResultCard>
      ) : (
        <Locating />
      )}
    </div>
  );
}

function Locating() {
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-20 bg-surface p-5"
    >
      <span className="flex size-[42px] shrink-0 items-center justify-center rounded-12 bg-canvas">
        <LocationIcon />
      </span>
      <div>
        <p
          lang="en"
          className="font-latin text-section font-medium tracking-latin"
        >
          Finding your location…
        </p>
        <p className="text-meta font-normal text-muted">
          この近くのお店を探しています。
        </p>
      </div>
    </div>
  );
}
