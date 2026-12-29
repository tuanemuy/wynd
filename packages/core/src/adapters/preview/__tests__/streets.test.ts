import { isSystemError } from "@repo/core/application/errors";
import type { MapArchive } from "@repo/core/application/ports/mapArchive";
import { describe, expect, it } from "vitest";
import { createSampleMap } from "../../map/sampleMap";
import { clip, readStreets } from "../streets";
import { mapOf } from "./engines";
import { OSAKA, point } from "./previewRendererContract";

const KYOTO = point(35.0089, 135.7663);
const VIEW = {
  box: { left: 0, top: 0, right: 1200, bottom: 374 },
  center: { x: 600, y: 187 },
  metersPerPixel: 0.55,
};

describe("readStreets", () => {
  const map = mapOf(createSampleMap([KYOTO]));

  it("reads the streets around the location, to scale", async () => {
    const streets = await readStreets(map, KYOTO, VIEW);
    expect(streets.attribution).toBe("架空の見本の地図");
    expect(streets.buildings).not.toBe("");
    // The blocks are 120 m wide, and the location is in the middle of one.
    const columns = [
      ...`${streets.roads.minor}${streets.roads.major}`.matchAll(
        /M([\d.-]+) [\d.-]+L([\d.-]+) /g,
      ),
    ]
      .filter(([, from, to]) => from === to)
      .map(([, x]) => Number(x) - VIEW.center.x)
      .filter((x) => Math.abs(x) < 130);
    expect(columns.some((x) => x < 0) && columns.some((x) => x > 0)).toBe(true);
    for (const x of columns) {
      expect(Math.abs(Math.abs(x) - 60 / 0.55)).toBeLessThan(2);
    }
  });

  it("keeps the named streets within the drawing", async () => {
    const { runs } = await readStreets(map, KYOTO, VIEW);
    expect(runs.length).toBeGreaterThan(0);
    for (const { x, y } of runs.flatMap(({ from, to }) => [from, to])) {
      expect(x).toBeGreaterThanOrEqual(-0.001);
      expect(x).toBeLessThanOrEqual(1200.001);
      expect(y).toBeGreaterThanOrEqual(-0.001);
      expect(y).toBeLessThanOrEqual(374.001);
    }
  });

  it.each<[string, MapArchive, typeof KYOTO]>([
    ["the map is not there", { read: async () => null }, KYOTO],
    [
      "the storage fails",
      {
        read: async () => {
          throw new Error("offline");
        },
      },
      KYOTO,
    ],
    ["the map does not cover the location", map, OSAKA],
  ])("throws when %s", async (_, archive, location) => {
    const failed = await readStreets(archive, location, VIEW).then(
      () => null,
      (error: unknown) => error,
    );
    expect(isSystemError(failed)).toBe(true);
  });
});

describe("clip", () => {
  const box = { left: 0, top: 0, right: 10, bottom: 10 };
  it.each([
    [
      { x: -5, y: 5 },
      { x: 15, y: 5 },
      [
        { x: 0, y: 5 },
        { x: 10, y: 5 },
      ],
    ],
    [
      { x: 5, y: 15 },
      { x: 5, y: 2 },
      [
        { x: 5, y: 10 },
        { x: 5, y: 2 },
      ],
    ],
    [
      { x: 2, y: 2 },
      { x: 3, y: 4 },
      [
        { x: 2, y: 2 },
        { x: 3, y: 4 },
      ],
    ],
    [{ x: -5, y: 11 }, { x: 15, y: 11 }, null],
    [{ x: -5, y: 2 }, { x: 2, y: -8 }, null],
  ])("keeps what is within the box, case %#", (from, to, expected) => {
    expect(clip(from, to, box)).toEqual(expected);
  });
});
