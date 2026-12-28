/** `length` may reach past the end. */
export type ByteRange = Readonly<{ offset: number; length: number }>;

export type MapPart = Readonly<{
  kind: "Part";
  body: ReadableStream<Uint8Array>;
  /** What the body holds. */
  range: ByteRange;
  /** Of the whole archive, in bytes. */
  size: number;
  /** Changes with the archive. Quoted, as in the header. */
  etag: string;
}>;

/**
 * The PMTiles archive of the map, with the layers of the Protomaps basemap. The
 * map on the screen and the streets of the preview images come from it.
 */
export interface MapArchive {
  /** `null` stands for the whole archive, or for an archive that is not there. */
  read(
    range: ByteRange | null,
  ): Promise<MapPart | Readonly<{ kind: "OutOfRange"; size: number }> | null>;
}
