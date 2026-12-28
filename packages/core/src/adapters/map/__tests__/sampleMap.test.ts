import { PMTiles } from "pmtiles";
import { expect, it } from "vitest";
import { createPmtilesArchive } from "../pmtilesArchive";
import { createSampleMap } from "../sampleMap";

const TOWN = { lat: 35.0089, lng: 135.7663 };

const open = (archive: Uint8Array) =>
  new PMTiles({
    getKey: () => "sample",
    getBytes: async (offset, length) => ({
      data: archive.slice(offset, offset + length).buffer as ArrayBuffer,
    }),
  });

const text = (data: ArrayBuffer | undefined) =>
  data ? new TextDecoder().decode(data) : null;

it("makes an archive that the reader of PMTiles understands", async () => {
  const map = createSampleMap([TOWN]);
  expect(map.length).toBeLessThan(1_500_000);
  const archive = open(map);
  expect(await archive.getHeader()).toMatchObject({
    minZoom: 0,
    maxZoom: 14,
    tileType: 1,
    minLon: 115,
    maxLat: 54,
  });
  expect(await archive.getMetadata()).toMatchObject({
    attribution: "架空の見本の地図",
  });

  const country = text((await archive.getZxy(4, 14, 6))?.data);
  expect(country).toContain("earth");
  expect(country).toContain("東京");
  const n = 2 ** 14;
  const x = Math.floor(((TOWN.lng + 180) / 360) * n);
  const radians = (TOWN.lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2) * n);
  const town = text((await archive.getZxy(14, x, y))?.data);
  expect(town).toContain("roads");
  expect(town).toContain("major_road");
  expect(await archive.getZxy(14, 0, 0)).toBeUndefined();
});

it("reads back every tile where it was put, also far apart", async () => {
  const bytes = (value: number, length: number) =>
    new Uint8Array(length).fill(value);
  const archive = open(
    createPmtilesArchive(
      [
        { id: 0, bytes: bytes(1, 3) },
        { id: 5, bytes: bytes(2, 200) },
        { id: 300_000_000, bytes: bytes(3, 1) },
      ],
      {
        minZoom: 0,
        maxZoom: 14,
        bounds: [-10.5, -20, 30, 40],
        center: [1.5, -2.5, 3],
        metadata: { a: "あ" },
      },
    ),
  );
  expect((await archive.getZxy(0, 0, 0))?.data.byteLength).toBe(3);
  expect((await archive.getZxy(2, 0, 0))?.data.byteLength).toBe(200);
  expect(await archive.getHeader()).toMatchObject({
    minLon: -10.5,
    centerLat: -2.5,
    centerZoom: 3,
    numAddressedTiles: 3,
  });
  expect(await archive.getMetadata()).toEqual({ a: "あ" });
});

it("refuses more tiles than one directory holds", () => {
  const tiles = Array.from({ length: 9000 }, (_, id) => ({
    id,
    bytes: new Uint8Array(1),
  }));
  expect(() =>
    createPmtilesArchive(tiles, {
      minZoom: 0,
      maxZoom: 1,
      bounds: [0, 0, 0, 0],
      center: [0, 0, 0],
      metadata: {},
    }),
  ).toThrow("Too many tiles");
});
