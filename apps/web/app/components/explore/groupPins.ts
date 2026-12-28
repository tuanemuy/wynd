import type { Location } from "./range";

/** Closer than this, a pin covers the one behind it. In pixels. */
const PIN_SIZE = 40;
const TILE_SIZE = 512;

type Point = Readonly<{ x: number; y: number }>;

/** In pixels of the whole world at a zoom, in the projection of the map. */
function toPixels({ lat, lng }: Location, zoom: number): Point {
  const world = TILE_SIZE * 2 ** zoom;
  const sin = Math.sin((lat * Math.PI) / 180);
  return {
    x: (lng / 360) * world,
    y: (Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * world,
  };
}

const isCovered = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y) < PIN_SIZE;

/**
 * Puts the pins that would cover each other at this zoom together, around the
 * first one of each group. Keeps the order.
 */
export function groupPins<T extends Readonly<{ location: Location }>>(
  pins: readonly T[],
  zoom: number,
): readonly (readonly [T, ...T[]])[] {
  const groups: { at: Point; members: [T, ...T[]] }[] = [];
  for (const pin of pins) {
    const at = toPixels(pin.location, zoom);
    const group = groups.find((other) => isCovered(other.at, at));
    if (group) group.members.push(pin);
    else groups.push({ at, members: [pin] });
  }
  return groups.map(({ members }) => members);
}
