import type { Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useEffectEvent, useState } from "react";

/**
 * Keeps the value as it is while a finger is on a pin of the map. The browser
 * sends the moves of a finger to what it came down on, and the map hears of
 * them no more when a new value takes that pin away.
 */
export function useHeldByFinger<T>(value: T, map: MapLibreMap | undefined): T {
  const [held, setHeld] = useState<Readonly<{ value: T }> | null>(null);
  const hold = useEffectEvent(() => setHeld((current) => current ?? { value }));

  useEffect(() => {
    if (!map) return;
    const canvas = map.getCanvasContainer();
    const touched = new Set<HTMLElement>();
    const onStart = ({ target }: TouchEvent) => {
      if (!(target instanceof HTMLElement && target.closest("button"))) return;
      const onEnd = ({ targetTouches }: TouchEvent) => {
        if (targetTouches.length > 0) return;
        target.removeEventListener("touchend", onEnd);
        target.removeEventListener("touchcancel", onEnd);
        touched.delete(target);
        if (touched.size === 0) setHeld(null);
      };
      if (touched.has(target)) return;
      touched.add(target);
      // On the target itself: these still reach it after it is gone.
      target.addEventListener("touchend", onEnd);
      target.addEventListener("touchcancel", onEnd);
      hold();
    };
    canvas.addEventListener("touchstart", onStart, { passive: true });
    return () => canvas.removeEventListener("touchstart", onStart);
  }, [map]);

  return held ? held.value : value;
}
