import { useEffect, useEffectEvent, useState } from "react";
import { locate } from "./currentLocation";
import { readLastRange } from "./lastRange";
import { type Range, rangeAround } from "./range";

/**
 * Finds the range to open with while there is none: around the location of the
 * device, or else the one shown last on it. `unavailable` when there is neither.
 */
export function useFirstRange(
  needed: boolean,
  onFind: (range: Range) => void,
): "finding" | "unavailable" {
  const [failed, setFailed] = useState(false);
  const find = useEffectEvent(onFind);

  useEffect(() => {
    if (!needed) return;
    return locate({
      onFound: (location) => find(rangeAround(location)),
      onFail: () => {
        const last = readLastRange();
        if (last) find(last);
        else setFailed(true);
      },
    });
  }, [needed]);

  return failed ? "unavailable" : "finding";
}
