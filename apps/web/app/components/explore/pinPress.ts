import type { Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useState } from "react";

/** The click of a press comes after the pointer is up. */
const CLICK_MS = 100;

/** Whether a finger or the mouse is down that came down on a pin of the map. */
export function usePinPress(map: MapLibreMap | undefined): boolean {
  const [isPressed, setIsPressed] = useState(false);

  useEffect(() => {
    if (!map) return;
    const canvas = map.getCanvasContainer();
    const pointers = new Set<number>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onDown = ({ target, pointerId }: PointerEvent) => {
      if (!(target instanceof Element && target.closest("button"))) return;
      pointers.add(pointerId);
      clearTimeout(timer);
      setIsPressed(true);
    };
    const onUp = ({ pointerId }: PointerEvent) => {
      if (!pointers.delete(pointerId) || pointers.size > 0) return;
      timer = setTimeout(() => setIsPressed(false), CLICK_MS);
    };
    canvas.addEventListener("pointerdown", onDown);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      clearTimeout(timer);
      setIsPressed(false);
    };
  }, [map]);

  return isPressed;
}

/** The value as it was when `isKept` became true, for as long as it is. */
export function useKept<T>(value: T, isKept: boolean): T {
  const [kept, setKept] = useState<Readonly<{ value: T }>>({ value });
  if (!isKept && kept.value !== value) setKept({ value });
  return isKept ? kept.value : value;
}
