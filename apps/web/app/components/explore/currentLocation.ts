import { useSyncExternalStore } from "react";
import type { Location } from "./range";

const LOCATION_TIMEOUT_MS = 10_000;
/** Covers a permission prompt that is closed without an answer. */
const ANSWER_TIMEOUT_MS = 20_000;

let current: Location | null = null;
const listeners = new Set<() => void>();

function remember(location: Location): void {
  current = location;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Where the device was last found since the app was opened. */
export const useCurrentLocation = (): Location | null =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );

/**
 * Asks the device where it is. `onFound` may still come after `onFail`, when
 * the person answers late. Returns what stops both.
 */
export function locate({
  onFound,
  onFail,
}: {
  onFound: (location: Location) => void;
  onFail: () => void;
}): () => void {
  let active = true;
  const timer = setTimeout(onFail, ANSWER_TIMEOUT_MS);
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      clearTimeout(timer);
      if (!active) return;
      const location = { lat: coords.latitude, lng: coords.longitude };
      remember(location);
      onFound(location);
    },
    () => {
      clearTimeout(timer);
      if (active) onFail();
    },
    { timeout: LOCATION_TIMEOUT_MS },
  );
  return () => {
    active = false;
    clearTimeout(timer);
  };
}
