import { MAP_COLORS } from "@repo/core/look";
import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";

export const TILES_SOURCE = "tiles";
/** Where the archive ends. Further in, its last tiles are enlarged. */
const TOWN_ZOOM = 9;

const kindIs = (...kinds: string[]): ExpressionSpecification => [
  "in",
  ["get", "kind"],
  ["literal", kinds],
];
const NAME: ExpressionSpecification = [
  "coalesce",
  ["get", "name:ja"],
  ["get", "name"],
];
const widthByZoom = (
  ...stops: [zoom: number, width: number][]
): ExpressionSpecification => [
  "interpolate",
  ["exponential", 1.6],
  ["zoom"],
  ...stops.flat(),
];

const MAJOR_WIDTH = widthByZoom([10, 0.8], [14, 5], [16, 14], [19, 60]);
const MINOR_WIDTH = widthByZoom([12, 0.5], [14, 2.5], [16, 8], [19, 36]);
const MAJOR = kindIs("highway", "major_road");
const MINOR = kindIs("minor_road");

const halo = { "text-halo-color": MAP_COLORS.halo, "text-halo-width": 1.2 };

/** The map of the frames, over the layers of the Protomaps basemap. */
export const mapStyle = (tilesUrl: string): StyleSpecification => ({
  version: 8,
  sources: { [TILES_SOURCE]: { type: "vector", url: tilesUrl } },
  layers: [
    {
      id: "background",
      type: "background",
      paint: {
        // The sea of the country. In a town, what the archive leaves out is land.
        "background-color": [
          "interpolate",
          ["linear"],
          ["zoom"],
          TOWN_ZOOM - 1,
          MAP_COLORS.sea,
          TOWN_ZOOM,
          MAP_COLORS.ground,
        ],
      },
    },
    {
      id: "earth",
      type: "fill",
      source: TILES_SOURCE,
      "source-layer": "earth",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: {
        "fill-color": [
          "interpolate",
          ["linear"],
          ["zoom"],
          TOWN_ZOOM,
          [
            "case",
            ["==", ["get", "foreign"], true],
            MAP_COLORS.foreign,
            MAP_COLORS.land,
          ],
          TOWN_ZOOM + 3,
          MAP_COLORS.ground,
        ],
      },
    },
    {
      id: "parks",
      type: "fill",
      source: TILES_SOURCE,
      "source-layer": "landuse",
      filter: kindIs("park", "garden", "forest", "wood", "grass", "cemetery"),
      paint: { "fill-color": MAP_COLORS.park },
    },
    {
      id: "water",
      type: "fill",
      source: TILES_SOURCE,
      "source-layer": "water",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": MAP_COLORS.water },
    },
    {
      id: "buildings",
      type: "fill",
      source: TILES_SOURCE,
      "source-layer": "buildings",
      minzoom: 13,
      paint: {
        "fill-color": MAP_COLORS.building,
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 14.5, 0.7],
      },
    },
    ...(
      [
        ["minor", MINOR, MINOR_WIDTH],
        ["major", MAJOR, MAJOR_WIDTH],
      ] as const
    ).flatMap(([id, filter, width]) => [
      {
        id: `${id}-road-edges`,
        type: "line" as const,
        source: TILES_SOURCE,
        "source-layer": "roads",
        minzoom: 13,
        filter,
        layout: { "line-cap": "butt" as const },
        paint: {
          "line-color": MAP_COLORS.roadEdge,
          "line-width": 1,
          "line-gap-width": width,
        },
      },
      {
        id: `${id}-roads`,
        type: "line" as const,
        source: TILES_SOURCE,
        "source-layer": "roads",
        filter,
        layout: { "line-cap": "round" as const },
        paint: { "line-color": MAP_COLORS.road, "line-width": width },
      },
    ]),
    {
      id: "water-labels",
      type: "symbol",
      source: TILES_SOURCE,
      "source-layer": "water",
      minzoom: 13,
      filter: ["==", ["geometry-type"], "LineString"],
      layout: {
        "symbol-placement": "line",
        "text-field": NAME,
        "text-size": 12,
      },
      paint: { "text-color": MAP_COLORS.waterLabel },
    },
    {
      id: "road-labels",
      type: "symbol",
      source: TILES_SOURCE,
      "source-layer": "roads",
      minzoom: 14,
      layout: {
        "symbol-placement": "line",
        "symbol-spacing": 320,
        "text-field": NAME,
        "text-size": 10.5,
      },
      paint: { "text-color": MAP_COLORS.label, ...halo },
    },
    {
      id: "place-labels",
      type: "symbol",
      source: TILES_SOURCE,
      "source-layer": "places",
      filter: [
        "step",
        ["zoom"],
        kindIs("locality"),
        TOWN_ZOOM + 3,
        kindIs("locality", "neighbourhood"),
      ],
      layout: {
        "text-field": NAME,
        "text-size": ["step", ["zoom"], 11.5, TOWN_ZOOM, 17],
        "text-letter-spacing": 0.08,
      },
      paint: { "text-color": MAP_COLORS.label, ...halo },
    },
  ],
});
