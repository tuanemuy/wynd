/** One tile of a PMTiles archive, uncompressed. */
export type ArchiveTile = Readonly<{ id: number; bytes: Uint8Array }>;

type Description = Readonly<{
  minZoom: number;
  maxZoom: number;
  /** [west, south, east, north] */
  bounds: readonly [number, number, number, number];
  center: readonly [lng: number, lat: number, zoom: number];
  metadata: Readonly<Record<string, unknown>>;
}>;

const HEADER_BYTES = 127;
const NO_COMPRESSION = 1;
const VECTOR_TILES = 1;

function varint(value: number): number[] {
  const bytes: number[] = [];
  let rest = value;
  while (rest >= 0x80) {
    bytes.push((rest % 0x80) | 0x80);
    rest = Math.floor(rest / 0x80);
  }
  return [...bytes, rest];
}

/** Every tile follows the one before it, so only the first has an offset. */
function directory(tiles: readonly ArchiveTile[]): Uint8Array {
  const deltas = tiles.map(({ id }, i) => id - (tiles[i - 1]?.id ?? 0));
  return Uint8Array.from(
    [
      tiles.length,
      ...deltas,
      ...tiles.map(() => 1),
      ...tiles.map(({ bytes }) => bytes.length),
      ...tiles.map((_, i) => (i === 0 ? 1 : 0)),
    ].flatMap(varint),
  );
}

/**
 * Writes an archive of version 3 with a single directory, which is enough for
 * a few thousand tiles. The tiles must be ordered by id.
 * https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md
 */
export function createPmtilesArchive(
  tiles: readonly ArchiveTile[],
  { minZoom, maxZoom, bounds, center, metadata }: Description,
): Uint8Array {
  const root = directory(tiles);
  // A reader takes the header and the root directory in one request of 16 KB.
  if (HEADER_BYTES + root.length > 16_384) {
    throw new Error("Too many tiles for a single directory");
  }
  const json = new TextEncoder().encode(JSON.stringify(metadata));
  const dataLength = tiles.reduce((sum, { bytes }) => sum + bytes.length, 0);
  const metadataOffset = HEADER_BYTES + root.length;
  const dataOffset = metadataOffset + json.length;

  const archive = new Uint8Array(dataOffset + dataLength);
  const view = new DataView(archive.buffer);
  archive.set(new TextEncoder().encode("PMTiles"));
  view.setUint8(7, 3);
  [
    HEADER_BYTES,
    root.length,
    metadataOffset,
    json.length,
    dataOffset,
    0,
    dataOffset,
    dataLength,
    tiles.length,
    tiles.length,
    tiles.length,
  ].forEach((value, i) => {
    view.setBigUint64(8 + i * 8, BigInt(value), true);
  });
  // Clustered, then the compression of the directories and that of the tiles.
  [1, NO_COMPRESSION, NO_COMPRESSION, VECTOR_TILES, minZoom, maxZoom].forEach(
    (value, i) => {
      view.setUint8(96 + i, value);
    },
  );
  const degrees = (offset: number, value: number) =>
    view.setInt32(offset, Math.round(value * 1e7), true);
  bounds.forEach((value, i) => {
    degrees(102 + i * 4, value);
  });
  view.setUint8(118, center[2]);
  degrees(119, center[0]);
  degrees(123, center[1]);

  archive.set(root, HEADER_BYTES);
  archive.set(json, metadataOffset);
  let offset = dataOffset;
  for (const { bytes } of tiles) {
    archive.set(bytes, offset);
    offset += bytes.length;
  }
  return archive;
}
