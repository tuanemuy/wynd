import { GeoJSONVT } from "@maplibre/geojson-vt";
import { fromGeojsonVt } from "@maplibre/vt-pbf";
import type { Feature, GeoJsonProperties, Geometry } from "geojson";
import { zxyToTileId } from "pmtiles";
import { type ArchiveTile, createPmtilesArchive } from "./pmtilesArchive";

type Position = [lng: number, lat: number];
type Layers = Readonly<Record<string, readonly Feature[]>>;
type Center = Readonly<{ lat: number; lng: number }>;

const LAST_COUNTRY_ZOOM = 8;
const MAX_ZOOM = 14;
const ATTRIBUTION = "架空の見本の地図";

const METERS_PER_DEGREE = 111_195;
/** How far from its center the streets of a town go. */
const TOWN_RADIUS_METERS = 3000;
const BLOCK_METERS = 120;

const feature = (
  geometry: Geometry,
  properties: GeoJsonProperties,
): Feature => ({ type: "Feature", geometry, properties });

const polygon = (ring: Position[], properties: GeoJsonProperties): Feature =>
  feature(
    { type: "Polygon", coordinates: [[...ring, ring[0] as Position]] },
    properties,
  );

// Clockwise from the north west, a few points per side.
const HOKKAIDO: Position[] = [
  [141.6, 45.4],
  [142.1, 45.5],
  [143.6, 44.2],
  [145.3, 44.3],
  [145.1, 43.6],
  [145.8, 43.4],
  [144.4, 42.9],
  [143.3, 42.0],
  [142.0, 42.6],
  [141.0, 42.4],
  [141.1, 41.8],
  [140.2, 41.4],
  [139.8, 42.3],
  [140.3, 43.3],
  [141.3, 43.3],
  [141.7, 44.0],
];
const HONSHU: Position[] = [
  [140.3, 41.2],
  [141.4, 41.4],
  [141.5, 40.5],
  [142.0, 39.6],
  [141.5, 38.4],
  [140.9, 38.0],
  [141.0, 36.9],
  [140.6, 36.2],
  [140.8, 35.7],
  [140.3, 35.1],
  [139.8, 34.9],
  [139.8, 35.6],
  [139.1, 35.2],
  [138.8, 34.6],
  [138.2, 34.6],
  [137.0, 34.6],
  [136.7, 35.0],
  [136.9, 34.3],
  [135.8, 33.4],
  [135.1, 33.9],
  [135.2, 34.6],
  [133.9, 34.5],
  [132.4, 34.3],
  [131.0, 34.0],
  [130.9, 34.4],
  [132.6, 35.4],
  [133.3, 35.5],
  [135.2, 35.7],
  [136.0, 35.7],
  [136.7, 36.8],
  [137.3, 37.5],
  [137.1, 36.8],
  [138.5, 37.3],
  [139.4, 38.1],
  [140.0, 39.7],
  [139.9, 40.6],
];
const SHIKOKU: Position[] = [
  [132.7, 33.9],
  [133.6, 34.2],
  [134.6, 34.2],
  [134.7, 33.8],
  [134.2, 33.3],
  [133.6, 33.5],
  [133.0, 32.7],
  [132.4, 33.3],
];
const KYUSHU: Position[] = [
  [130.9, 33.9],
  [131.7, 33.6],
  [131.9, 32.8],
  [131.4, 31.4],
  [130.7, 31.1],
  [130.2, 31.3],
  [130.2, 32.1],
  [129.8, 32.7],
  [129.7, 33.3],
  [130.4, 33.6],
];
const OKINAWA: Position[] = [
  [127.7, 26.1],
  [127.7, 26.4],
  [128.2, 26.8],
  [128.3, 26.7],
  [127.9, 26.4],
];
const SADO: Position[] = [
  [138.2, 37.8],
  [138.5, 38.3],
  [138.5, 38.0],
];
const KOREA: Position[] = [
  [126.6, 34.3],
  [126.4, 36.5],
  [126.6, 37.7],
  [125.0, 38.0],
  [125.2, 39.6],
  [124.4, 40.0],
  [121.6, 38.9],
  [122.0, 40.6],
  [117.5, 38.8],
  [115.0, 39.0],
  [115.0, 54.0],
  [140.5, 54.0],
  [140.4, 48.5],
  [138.0, 46.3],
  [135.5, 44.0],
  [133.0, 42.8],
  [130.7, 42.3],
  [129.7, 41.0],
  [127.5, 39.6],
  [128.4, 38.6],
  [129.4, 37.0],
  [129.4, 35.5],
  [128.0, 34.8],
];
const CHINA: Position[] = [
  [115.0, 37.8],
  [118.9, 37.5],
  [122.5, 37.3],
  [119.3, 35.0],
  [121.9, 31.7],
  [121.8, 29.0],
  [119.5, 25.5],
  [115.0, 22.7],
];
const SAKHALIN: Position[] = [
  [142.0, 46.0],
  [142.2, 54.0],
  [143.2, 53.0],
  [143.0, 49.3],
  [144.5, 48.8],
  [142.8, 47.2],
  [143.5, 46.1],
];

const CITIES: readonly [string, number, number][] = [
  ["札幌", 141.35, 43.06],
  ["仙台", 140.87, 38.27],
  ["東京", 139.77, 35.68],
  ["京都", 135.77, 35.01],
  ["大阪", 135.4, 34.5],
  ["福岡", 130.4, 33.59],
  ["那覇", 127.68, 26.21],
];

const COUNTRY: Layers = {
  earth: [
    ...[HOKKAIDO, HONSHU, SHIKOKU, KYUSHU, OKINAWA, SADO].map((ring) =>
      polygon(ring, { kind: "earth" }),
    ),
    ...[KOREA, CHINA, SAKHALIN].map((ring) =>
      polygon(ring, { kind: "earth", foreign: true }),
    ),
  ],
  places: CITIES.map(([name, lng, lat]) =>
    feature(
      { type: "Point", coordinates: [lng, lat] },
      { kind: "locality", name },
    ),
  ),
};

const COLUMN_NAMES = ["さざなみ通", "楓通", "灯籠通", "つばめ通"];
const ROW_NAMES = ["一の通", "鈴の通", "月見通", "若草通"];
/** One street in this many is a major one. */
const MAJOR_EVERY = 4;

function townLayers({ lat, lng }: Center): Layers {
  const at = (x: number, y: number): Position => [
    lng + x / (METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180)),
    lat + y / METERS_PER_DEGREE,
  ];
  const box = (left: number, bottom: number, width: number, height: number) =>
    [
      at(left, bottom + height),
      at(left + width, bottom + height),
      at(left + width, bottom),
      at(left, bottom),
    ] satisfies Position[];

  const count = Math.floor(TOWN_RADIUS_METERS / BLOCK_METERS);
  const lines = Array.from({ length: count * 2 + 1 }, (_, i) => i - count);
  /** The river takes the place of a column of blocks. */
  const RIVER_COLUMN = 4;
  const nameOf = (names: readonly string[], line: number) =>
    line % 2 === 0
      ? names[(line / 2 + count * names.length) % names.length]
      : undefined;
  const road = (line: number, from: Position, to: Position, name?: string) =>
    feature(
      { type: "LineString", coordinates: [from, to] },
      {
        kind: line % MAJOR_EVERY === 0 ? "major_road" : "minor_road",
        ...(name ? { name } : {}),
      },
    );
  const edge = TOWN_RADIUS_METERS;
  // Half a block off the center, so that no street runs through it.
  const position = (line: number) => (line + 0.5) * BLOCK_METERS;

  return {
    earth: [polygon(box(-edge, -edge, edge * 2, edge * 2), { kind: "earth" })],
    landuse: lines.flatMap((column) =>
      lines
        .filter((row) => (column * 7 + row * 13) % 37 === 0)
        .map((row) =>
          polygon(box(position(column) + 10, position(row) + 10, 100, 100), {
            kind: "park",
          }),
        ),
    ),
    water: [
      polygon(
        box(position(RIVER_COLUMN) + 15, -edge, BLOCK_METERS - 30, edge * 2),
        { kind: "river" },
      ),
      feature(
        {
          type: "LineString",
          coordinates: [
            at(position(RIVER_COLUMN) + BLOCK_METERS / 2, edge),
            at(position(RIVER_COLUMN) + BLOCK_METERS / 2, -edge),
          ],
        },
        { kind: "river", name: "みなも川" },
      ),
    ],
    buildings: lines.flatMap((column) =>
      lines
        .filter(
          (row) =>
            column !== RIVER_COLUMN && (column * 7 + row * 13) % 37 !== 0,
        )
        .map((row) => {
          const inset = 16 + ((((column * 5 + row * 3) % 4) + 4) % 4) * 5;
          return polygon(
            box(
              position(column) + inset,
              position(row) + 16,
              BLOCK_METERS - inset - 16,
              BLOCK_METERS - 32,
            ),
            { kind: "building" },
          );
        }),
    ),
    roads: [
      ...lines.map((line) =>
        road(
          line,
          at(position(line), edge),
          at(position(line), -edge),
          nameOf(COLUMN_NAMES, line),
        ),
      ),
      ...lines.map((line) =>
        road(
          line + 1,
          at(-edge, position(line)),
          at(edge, position(line)),
          nameOf(ROW_NAMES, line),
        ),
      ),
    ],
    places: [
      feature(
        { type: "Point", coordinates: at(-420, 420) },
        { kind: "neighbourhood", name: "見本町" },
      ),
      feature(
        { type: "Point", coordinates: at(780, -640) },
        { kind: "neighbourhood", name: "みなも町" },
      ),
    ],
  };
}

type Bounds = readonly [
  west: number,
  south: number,
  east: number,
  north: number,
];

const tileX = (lng: number, zoom: number) =>
  Math.floor(((lng + 180) / 360) * 2 ** zoom);
const tileY = (lat: number, zoom: number) => {
  const radians = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2) * 2 ** zoom,
  );
};

function tilesOf(
  layers: Layers,
  [west, south, east, north]: Bounds,
  minZoom: number,
  maxZoom: number,
): ArchiveTile[] {
  const indexes = Object.entries(layers).map(
    ([name, features]) =>
      [
        name,
        new GeoJSONVT(
          { type: "FeatureCollection", features: [...features] },
          { maxZoom, indexMaxZoom: 0, buffer: 128, tolerance: 1 },
        ),
      ] as const,
  );
  const tiles: ArchiveTile[] = [];
  for (let z = minZoom; z <= maxZoom; z++) {
    for (let x = tileX(west, z); x <= tileX(east, z); x++) {
      for (let y = tileY(north, z); y <= tileY(south, z); y++) {
        const found = indexes.flatMap(([name, index]) => {
          const tile = index.getTile(z, x, y);
          return tile && tile.features.length > 0
            ? [[name, tile] as const]
            : [];
        });
        if (found.length === 0) continue;
        tiles.push({
          id: zxyToTileId(z, x, y),
          bytes: fromGeojsonVt(Object.fromEntries(found), {
            version: 2,
            extent: 4096,
          }),
        });
      }
    }
  }
  return tiles;
}

const LAYERS = ["earth", "landuse", "water", "buildings", "roads", "places"];
const COUNTRY_BOUNDS: Bounds = [115, 20, 150, 54];

/**
 * A made-up map for local work and tests, in the layers and properties of the
 * Protomaps basemap (https://docs.protomaps.com/basemaps/layers), so that real
 * data takes its place without a change of the code. It holds a rough outline
 * of Japan, and made-up streets around the given points.
 */
export function createSampleMap(towns: readonly Center[]): Uint8Array {
  const townTiles = towns.flatMap((town) => {
    const lat = TOWN_RADIUS_METERS / METERS_PER_DEGREE;
    const lng = lat / Math.cos((town.lat * Math.PI) / 180);
    return tilesOf(
      townLayers(town),
      [town.lng - lng, town.lat - lat, town.lng + lng, town.lat + lat],
      LAST_COUNTRY_ZOOM + 1,
      MAX_ZOOM,
    );
  });
  const tiles = [
    ...tilesOf(COUNTRY, COUNTRY_BOUNDS, 0, LAST_COUNTRY_ZOOM),
    ...townTiles,
  ].sort((a, b) => a.id - b.id);

  return createPmtilesArchive(tiles, {
    minZoom: 0,
    maxZoom: MAX_ZOOM,
    bounds: COUNTRY_BOUNDS,
    center: [137, 37, 4],
    metadata: {
      name: "wynd の見本",
      type: "baselayer",
      attribution: ATTRIBUTION,
      vector_layers: LAYERS.map((id) => ({
        id,
        fields: {},
        minzoom: 0,
        maxzoom: MAX_ZOOM,
      })),
    },
  });
}
