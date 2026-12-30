import { VectorTile, type VectorTileFeature } from "@mapbox/vector-tile";
import { SystemError, SystemErrorCode } from "@repo/core/application/errors";
import type { MapArchive } from "@repo/core/application/ports/mapArchive";
import type { GeoPoint } from "@repo/core/domain/shared/geo";
import { PbfReader } from "pbf";
import { PMTiles } from "pmtiles";

export type Point = Readonly<{ x: number; y: number }>;
export type Box = Readonly<{
  left: number;
  top: number;
  right: number;
  bottom: number;
}>;

/** A part of a road or a river that has a name. */
export type NamedRun = Readonly<{
  name: string;
  water: boolean;
  from: Point;
  to: Point;
}>;

export const ROAD_LEVELS = ["alley", "minor", "major"] as const;
export type RoadLevel = (typeof ROAD_LEVELS)[number];

/** The paths are in pixels of the drawing. */
export type Streets = Readonly<{
  parks: string;
  water: string;
  buildings: string;
  roads: Readonly<Record<RoadLevel, string>>;
  runs: readonly NamedRun[];
  places: readonly Readonly<{ name: string; at: Point }>[];
  attribution: string;
}>;

const EQUATOR_METERS = 40_075_016.686;
/** Beyond the edge, so that no line ends within the drawing. */
const MARGIN = 40;
/** Under this many degrees, a bend does not end a run. */
const STRAIGHT_DEGREES = 6;

const PARKS = ["park", "garden", "forest", "wood", "grass", "cemetery"];
const PLACES = ["neighbourhood", "locality"];

const property = (feature: VectorTileFeature, key: string): string | null => {
  const value = feature.properties[key];
  return typeof value === "string" && value !== "" ? value : null;
};
const nameOf = (feature: VectorTileFeature) =>
  property(feature, "name:ja") ?? property(feature, "name");

function levelOf(feature: VectorTileFeature): RoadLevel | null {
  switch (property(feature, "kind")) {
    case "highway":
    case "major_road":
      return "major";
    case "minor_road":
      return property(feature, "kind_detail") === "service" ? "alley" : "minor";
    case "path":
      return "alley";
    default:
      return null;
  }
}

const round = (value: number) => Math.round(value * 10) / 10;

function pathOf(lines: readonly (readonly Point[])[], closed: boolean): string {
  return lines
    .map((line) => {
      const points = line.map(({ x, y }) => `${round(x)} ${round(y)}`);
      return `M${points.join("L")}${closed ? "Z" : ""}`;
    })
    .join("");
}

function reaches(lines: readonly (readonly Point[])[], box: Box): boolean {
  const points = lines.flat();
  return (
    points.some(({ x }) => x > box.left - MARGIN) &&
    points.some(({ x }) => x < box.right + MARGIN) &&
    points.some(({ y }) => y > box.top - MARGIN) &&
    points.some(({ y }) => y < box.bottom + MARGIN)
  );
}

/** The part of a segment within the box, after Liang and Barsky. */
export function clip(
  from: Point,
  to: Point,
  { left, top, right, bottom }: Box,
): readonly [Point, Point] | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let start = 0;
  let end = 1;
  for (const [step, room] of [
    [-dx, from.x - left],
    [dx, right - from.x],
    [-dy, from.y - top],
    [dy, bottom - from.y],
  ] as const) {
    if (step === 0) {
      if (room < 0) return null;
    } else if (step < 0) {
      start = Math.max(start, room / step);
    } else {
      end = Math.min(end, room / step);
    }
  }
  if (start >= end) return null;
  const at = (t: number) => ({ x: from.x + dx * t, y: from.y + dy * t });
  return [at(start), at(end)];
}

/** Splits a line where it bends. */
function runsOf(line: readonly Point[]): (readonly [Point, Point])[] {
  const runs: [Point, Point][] = [];
  const angle = (from: Point, to: Point) =>
    (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  for (const [i, to] of line.entries()) {
    const from = line[i - 1];
    if (!from) continue;
    const last = runs.at(-1);
    const bend = last ? Math.abs(angle(...last) - angle(from, to)) % 360 : 360;
    if (last && Math.min(bend, 360 - bend) < STRAIGHT_DEGREES) last[1] = to;
    else runs.push([from, to]);
  }
  return runs;
}

const unreadable = (message: string, cause?: unknown) =>
  new SystemError(SystemErrorCode.MapStorageError, message, cause);

function openArchive(map: MapArchive): PMTiles {
  // Made for each drawing: the cache of the reader keeps promises, which
  // another request of the same Worker must not await.
  return new PMTiles({
    getKey: () => "map",
    getBytes: async (offset, length) => {
      const part = await map.read({ offset, length });
      if (part?.kind !== "Part") throw unreadable("The map is not there");
      return { data: await new Response(part.body).arrayBuffer() };
    },
  });
}

/** The credit of the map is given in HTML, with links. */
const plainText = (html: string) =>
  html
    .replace(/<[^>]*>/g, "")
    .replace(/&copy;/g, "©")
    .replace(/&amp;/g, "&")
    .trim();

type TileAt = Readonly<{ x: number; y: number }>;

async function readTiles(
  map: MapArchive,
  location: GeoPoint,
  center: Point,
  box: Box,
  metersPerPixel: number,
) {
  const archive = openArchive(map);
  const { maxZoom } = await archive.getHeader();
  const count = 2 ** maxZoom;
  const latitude = (location.lat * Math.PI) / 180;
  const size = (EQUATOR_METERS * Math.cos(latitude)) / metersPerPixel / count;
  const home = {
    x: ((location.lng + 180) / 360) * count,
    y: ((1 - Math.asinh(Math.tan(latitude)) / Math.PI) / 2) * count,
  };
  const column = (x: number) => Math.floor(home.x + (x - center.x) / size);
  const row = (y: number) => Math.floor(home.y + (y - center.y) / size);
  const wanted: TileAt[] = [];
  for (let x = column(box.left); x <= column(box.right); x++) {
    for (let y = row(box.top); y <= row(box.bottom); y++) {
      if (y >= 0 && y < count) wanted.push({ x, y });
    }
  }
  const [metadata, ...tiles] = await Promise.all([
    archive.getMetadata() as Promise<{ attribution?: unknown } | null>,
    ...wanted.map(async ({ x, y }) => {
      const tile = await archive.getZxy(maxZoom, (x + count) % count, y);
      if (tile) {
        return {
          layers: new VectorTile(new PbfReader(new Uint8Array(tile.data)))
            .layers,
          left: center.x + (x - home.x) * size,
          top: center.y + (y - home.y) * size,
        };
      }
      // An empty tile next to the store can be the sea.
      if (x === Math.floor(home.x) && y === Math.floor(home.y)) {
        throw unreadable("The map does not cover the location");
      }
      return null;
    }),
  ]);
  return {
    size,
    tiles: tiles.filter((tile) => tile !== null),
    attribution:
      typeof metadata?.attribution === "string"
        ? plainText(metadata.attribution)
        : "",
  };
}

/** Reads what the map has in `box`, with the location at `center`. */
export async function readStreets(
  map: MapArchive,
  location: GeoPoint,
  {
    box,
    center,
    metersPerPixel,
  }: {
    box: Box;
    center: Point;
    metersPerPixel: number;
  },
): Promise<Streets> {
  try {
    const { size, tiles, attribution } = await readTiles(
      map,
      location,
      center,
      box,
      metersPerPixel,
    );
    const paths = { parks: "", water: "", buildings: "" };
    const roads = { alley: "", minor: "", major: "" };
    const runs: NamedRun[] = [];
    const places = new Map<string, Point>();

    for (const { layers, left, top } of tiles) {
      const read = (
        name: string,
        visit: (
          feature: VectorTileFeature,
          lines: Point[][],
          shape: "point" | "line" | "area" | null,
        ) => void,
      ) => {
        const layer = layers[name];
        for (let i = 0; i < (layer?.length ?? 0); i++) {
          const feature = layer?.feature(i);
          if (!feature) continue;
          const scale = size / feature.extent;
          const lines = feature.loadGeometry().map((line) =>
            line.map(({ x, y }) => ({
              x: left + x * scale,
              y: top + y * scale,
            })),
          );
          if (!reaches(lines, box)) continue;
          visit(
            feature,
            lines,
            ([null, "point", "line", "area"] as const)[feature.type] ?? null,
          );
        }
      };
      const nameRuns = (
        feature: VectorTileFeature,
        lines: Point[][],
        water: boolean,
      ) => {
        const name = nameOf(feature);
        if (name === null) return;
        for (const run of lines.flatMap(runsOf)) {
          const shown = clip(...run, box);
          if (shown) runs.push({ name, water, from: shown[0], to: shown[1] });
        }
      };

      read("landuse", (feature, lines, shape) => {
        if (
          shape === "area" &&
          PARKS.includes(property(feature, "kind") ?? "")
        ) {
          paths.parks += pathOf(lines, true);
        }
      });
      read("water", (feature, lines, shape) => {
        if (shape === "area") paths.water += pathOf(lines, true);
        if (shape === "line") nameRuns(feature, lines, true);
      });
      read("buildings", (_, lines, shape) => {
        if (shape === "area") paths.buildings += pathOf(lines, true);
      });
      read("roads", (feature, lines, shape) => {
        const level = levelOf(feature);
        if (shape !== "line" || level === null) return;
        roads[level] += pathOf(lines, false);
        nameRuns(feature, lines, false);
      });
      read("places", (feature, lines) => {
        const name = nameOf(feature);
        const at = lines[0]?.[0];
        if (name && at && PLACES.includes(property(feature, "kind") ?? "")) {
          places.set(name, at);
        }
      });
    }
    return {
      ...paths,
      roads,
      runs,
      places: [...places].map(([name, at]) => ({ name, at })),
      attribution,
    };
  } catch (error) {
    throw unreadable("Failed to read the streets", error);
  }
}
