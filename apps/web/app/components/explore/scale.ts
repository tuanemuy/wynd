const EARTH_CIRCUMFERENCE_METERS = 40_075_017;
const TILE_SIZE = 512;
const MAX_WIDTH = 64;

export const metersPerPixel = (lat: number, zoom: number): number =>
  (EARTH_CIRCUMFERENCE_METERS * Math.cos((lat * Math.PI) / 180)) /
  (TILE_SIZE * 2 ** zoom);

/** The longest round distance that fits the scale, and its width in pixels. */
export function scaleOf(
  lat: number,
  zoom: number,
): Readonly<{ label: string; width: number }> {
  const perPixel = metersPerPixel(lat, zoom);
  const longest = perPixel * MAX_WIDTH;
  const power = 10 ** Math.floor(Math.log10(longest));
  const step = [5, 2, 1].find((factor) => factor * power <= longest) ?? 1;
  const meters = step * power;
  return {
    label: meters < 1000 ? `${meters} m` : `${meters / 1000} km`,
    width: Math.round(meters / perPixel),
  };
}
