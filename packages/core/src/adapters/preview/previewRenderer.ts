import type { MapArchive } from "@repo/core/application/ports/mapArchive";
import { placeNameOf } from "@repo/core/area";
import type { PreviewRenderer } from "@repo/core/domain/store/ports/previewRenderer";
import type { PreviewContent } from "@repo/core/domain/store/valueObject";
import { CATEGORY_ICON, CATEGORY_LOOK, MAP_COLORS } from "@repo/core/look";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { placeLabels } from "./labels";
import { photoUrl } from "./photo";
import { type Box, ROAD_LEVELS, readStreets, type Streets } from "./streets";
import {
  breakInTwo,
  cutToWidth,
  loadTypeface,
  type ReadFont,
  type Typeface,
} from "./text";

// The sizes are those of the frame "OGP" of spec/design.
const WIDTH = 1200;
const HEIGHT = 630;
const MAP_HEIGHT = 374;
const PHOTO_WIDTH = 651;
const METERS_PER_PIXEL = 0.55;
/** Where the store is, as the frame has it. Next to a photo, in the middle. */
const STORE_X = 829.5;
const STORE_Y = 185;
const TILE = 130;
const TILE_ICON = 68.57;

const INK = "#0a0909";
const MUTED = "#655f5b";
const SURFACE = "#ffffff";

const TEXT_LEFT = 55;
const NAME_WIDTH = 865;
const NAME = { size: 67.28, smallest: 48, baseline: 480 };
const TWO_LINES = { size: 48, baselines: [440, 497] };
/** The category and the area. Cut with "…" where the smallest size is too long. */
const SUMMARY = { size: 44.15, smallest: 36, baseline: 566, width: 1090 };
const CREDIT = { size: 16, margin: 12 };

/** "wynd" in Manrope at weight 600, 67px high, on its baseline. */
const MARK_X = 973.6;
const MARK_BASELINE = 480;
const MARK_PATH =
  "M18.1 0L12.4 0L1.3-36.4L8.3-36.3L15.9-11.4L23.6-36.3L29.6-36.3L37.3-11.4L44.9-36.3L51.8-36.3L40.7 0L35.1 0L26.6-26.3M69.5 16.1L62.8 16.1L68.8-0.2L54.1-36.3L61.4-36.3L72.2-9L82.4-36.3L89.5-36.3M127.4 0L120.3 0L120.3-17.9Q120.3-20 119.9-22.2Q119.6-24.5 118.6-26.4Q117.6-28.3 115.8-29.5Q114-30.6 111.1-30.6Q109.2-30.6 107.5-30Q105.9-29.4 104.6-28Q103.3-26.6 102.6-24.4Q101.9-22.1 101.9-18.9L101.9 0L94.8 0L94.8-36.3L101.1-36.3L101.1-32Q102.6-33.9 104.7-35.2Q108.2-37.3 113.1-37.3Q116.8-37.3 119.4-36.1Q121.9-34.9 123.5-32.9Q125.1-30.9 126-28.6Q126.8-26.3 127.1-24.1Q127.4-21.9 127.4-20.2M150.6 1Q145.5 1 141.8-1.5Q138.2-4 136.2-8.4Q134.2-12.7 134.2-18.2Q134.2-23.7 136.2-28Q138.2-32.3 141.9-34.8Q145.6-37.3 150.7-37.3Q155.9-37.3 159.4-34.9Q160.1-34.4 160.6-33.8L160.6-48.4L167.7-48.4L167.7 0L161.4 0L161.4-3.3Q160.5-2.4 159.4-1.5Q155.8 1 150.6 1M151.6-5.3Q155-5.3 157.2-7Q159.4-8.6 160.4-11.5Q161.4-14.4 161.4-18.2Q161.4-22 160.4-24.9Q159.4-27.8 157.3-29.4Q155.1-31 151.8-31Q148.3-31 146.1-29.3Q143.8-27.6 142.7-24.7Q141.6-21.8 141.6-18.2Q141.6-14.6 142.7-11.7Q143.8-8.8 146-7.1Q148.2-5.3 151.6-5.3";

const ROAD_WIDTHS = { alley: 8, minor: 17, major: 28 } as const;
const ROAD_EDGE = 2;

type Engines = Readonly<{
  resvg: WebAssembly.Module;
  webpDecoder: WebAssembly.Module;
}>;

let ready = false;

async function prepare({ resvg }: Engines): Promise<void> {
  if (ready) return;
  await initWasm(resvg);
  ready = true;
}

function drawMap(
  { parks, water, buildings, roads }: Streets,
  labels: string,
): string {
  const strokes = (color: string, extra: number) =>
    ROAD_LEVELS.map(
      (level) =>
        `<path d="${roads[level]}" stroke="${color}" stroke-width="${ROAD_WIDTHS[level] + extra}"/>`,
    ).join("");
  return `<rect width="${WIDTH}" height="${MAP_HEIGHT}" fill="${MAP_COLORS.ground}"/>
<path d="${parks}" fill="${MAP_COLORS.park}"/>
<path d="${water}" fill="${MAP_COLORS.water}"/>
<path d="${buildings}" fill="${MAP_COLORS.building}"/>
<g fill="none" stroke-linejoin="round">${strokes(MAP_COLORS.roadEdge, ROAD_EDGE * 2)}<g stroke-linecap="round">${strokes(MAP_COLORS.road, 0)}</g></g>
${labels}`;
}

/** Has to stay out of the clipped map: resvg panics on a filter in there. */
function drawTile(category: PreviewContent["category"], x: number): string {
  const scale = TILE_ICON / CATEGORY_ICON.box;
  const corner = TILE_ICON / 2;
  const tile = `x="${x - TILE / 2}" y="${STORE_Y - TILE / 2}" width="${TILE}" height="${TILE}" rx="41"`;
  return `<rect ${tile} transform="translate(0 13.7)" fill="#2e2921" fill-opacity="0.12" filter="url(#shadow)"/>
<rect ${tile} fill="${SURFACE}"/>
<g transform="translate(${x - corner} ${STORE_Y - corner}) scale(${scale})" fill="none" stroke="${INK}" stroke-width="${CATEGORY_ICON.stroke}" stroke-linecap="round" stroke-linejoin="round">${CATEGORY_LOOK[
    category
  ].shape
    .map(
      ({ d, strokeWidth }) =>
        `<path d="${d}"${strokeWidth ? ` stroke-width="${strokeWidth}"` : ""}/>`,
    )
    .join("")}</g>`;
}

function drawName(name: string, typeface: Typeface): string {
  const draw = (text: string, size: number, baseline: number) =>
    `<path transform="translate(${TEXT_LEFT} ${baseline})" d="${typeface.line(text, size).path}"/>`;
  const fitting = (NAME.size * NAME_WIDTH) / typeface.measure(name, NAME.size);
  if (fitting >= NAME.smallest) {
    return draw(name, Math.min(NAME.size, fitting), NAME.baseline);
  }
  return breakInTwo(name, NAME_WIDTH, (text) =>
    typeface.measure(text, TWO_LINES.size),
  )
    .map((line, i) =>
      draw(line, TWO_LINES.size, TWO_LINES.baselines[i] ?? NAME.baseline),
    )
    .join("");
}

function drawSummary(text: string, typeface: Typeface): string {
  const fitting =
    (SUMMARY.size * SUMMARY.width) / typeface.measure(text, SUMMARY.size);
  const size = Math.max(SUMMARY.smallest, Math.min(SUMMARY.size, fitting));
  const line = cutToWidth(text, SUMMARY.width, (part) =>
    typeface.measure(part, size),
  );
  return `<path transform="translate(${TEXT_LEFT} ${SUMMARY.baseline})" d="${typeface.line(line, size).path}" fill="${MUTED}"/>`;
}

/** What a photo that covers all of its place leaves nowhere. */
const UNDER_PHOTO = 254;

function render(svg: string): Readonly<{
  png(): Uint8Array;
  photoShown(): boolean;
  free(): void;
}> {
  const drawing = new Resvg(svg, { font: { loadSystemFonts: false } });
  const image = drawing.render();
  drawing.free();
  return {
    png: () => image.asPng(),
    photoShown: () => {
      const { pixels } = image;
      for (let y = 0; y < MAP_HEIGHT; y += 1) {
        for (let x = 0; x < PHOTO_WIDTH; x += 1) {
          if (pixels[(y * WIDTH + x) * 4 + 3] !== UNDER_PHOTO) return true;
        }
      }
      return false;
    },
    free: () => image.free(),
  };
}

export function createPreviewRenderer(
  map: MapArchive,
  readFont: ReadFont,
  engines: Engines,
): PreviewRenderer {
  async function draw(
    { name, category, address, location }: PreviewContent,
    photo: string | null,
  ): Promise<string> {
    const box: Box = {
      left: photo === null ? 0 : PHOTO_WIDTH,
      top: 0,
      right: WIDTH,
      bottom: MAP_HEIGHT,
    };
    const x = photo === null ? STORE_X : (PHOTO_WIDTH + WIDTH) / 2;
    const streets = await readStreets(map, location, {
      box,
      center: { x, y: STORE_Y },
      metersPerPixel: METERS_PER_PIXEL,
    });
    const summary = [CATEGORY_LOOK[category].label, placeNameOf(address)]
      .filter((part) => part !== null)
      .join("  ·  ");
    const labels = placeLabels(streets, box, {
      left: x - TILE / 2 - 20,
      top: STORE_Y - TILE / 2 - 20,
      right: x + TILE / 2 + 20,
      bottom: STORE_Y + TILE / 2 + 30,
    });
    const typeface = await loadTypeface(
      [name, summary, streets.attribution, "…", ...labels.texts],
      readFont,
    );
    const credit = typeface.line(streets.attribution, CREDIT.size);
    // Nearly opaque, so that the pixels tell whether a photo was drawn on it.
    const picture =
      photo === null
        ? ""
        : `<rect width="${PHOTO_WIDTH}" height="${MAP_HEIGHT}" fill="${SURFACE}" fill-opacity="${UNDER_PHOTO / 255}"/>
<image width="${PHOTO_WIDTH}" height="${MAP_HEIGHT}" preserveAspectRatio="xMidYMid slice" href="${photo}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
<defs>
<clipPath id="map"><rect x="${box.left}" width="${box.right - box.left}" height="${MAP_HEIGHT}"/></clipPath>
<filter id="shadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="24"/></filter>
</defs>
${picture}
<g clip-path="url(#map)">
${drawMap(streets, labels.draw(typeface))}
<path transform="translate(${WIDTH - CREDIT.margin - credit.width} ${MAP_HEIGHT - CREDIT.margin})" d="${credit.path}" fill="${MAP_COLORS.label}" stroke="${MAP_COLORS.halo}" stroke-width="4" stroke-linejoin="round" paint-order="stroke"/>
</g>
${drawTile(category, x)}
<rect y="${MAP_HEIGHT}" width="${WIDTH}" height="${HEIGHT - MAP_HEIGHT}" fill="${SURFACE}"/>
<g fill="${INK}">${drawName(name, typeface)}<path transform="translate(${MARK_X} ${MARK_BASELINE})" d="${MARK_PATH}"/></g>
${drawSummary(summary, typeface)}
</svg>`;
  }

  return {
    render: async (content, photo) => {
      await prepare(engines);
      const url = photo && (await photoUrl(photo, engines.webpDecoder));
      if (url) {
        const image = render(await draw(content, url));
        try {
          if (image.photoShown()) return image.png();
        } finally {
          image.free();
        }
      }
      const image = render(await draw(content, null));
      try {
        return image.png();
      } finally {
        image.free();
      }
    },
  };
}
