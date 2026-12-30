import { useEffect, useState } from "react";
import { findSurveyAddressFn } from "../action";
import type { SurveyCenter } from "../schema";

/** The map often moves again right after it stopped. */
const MOVING_PAUSE_MS = 300;

/** About 1 m. Fitting the map moves its center by less. */
const keyOf = ({ lat, lng }: SurveyCenter) =>
  `${lat.toFixed(5)},${lng.toFixed(5)}`;

/** The address near the center, or `null` while and where none is known. */
export function useSurveyAddress(center: SurveyCenter | null): string | null {
  const [answer, setAnswer] = useState<Readonly<{
    key: string;
    address: string | null;
  }> | null>(null);
  const key = center && keyOf(center);
  const known = answer?.key === key;

  useEffect(() => {
    if (key === null || known) return;
    let active = true;
    const answerWith = (address: string | null) => {
      if (active) setAnswer({ key, address });
    };
    const timer = setTimeout(() => {
      const [lat, lng] = key.split(",").map(Number) as [number, number];
      findSurveyAddressFn({ data: { lat, lng } }).then(
        (result) =>
          answerWith(result.kind === "SurveyAddress" ? result.address : null),
        // The point is shown instead of a name.
        () => answerWith(null),
      );
    }, MOVING_PAUSE_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, known]);

  return known ? (answer?.address ?? null) : null;
}
