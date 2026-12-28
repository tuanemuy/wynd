import type { R2Bucket, R2ObjectBody } from "@cloudflare/workers-types";
import { SystemError, SystemErrorCode } from "@repo/core/application/errors";
import type {
  ByteRange,
  MapArchive,
  MapPart,
} from "@repo/core/application/ports/mapArchive";

/** To change the map, put another archive under this key. */
export const MAP_ARCHIVE_KEY = "map.pmtiles";

function toPart(object: R2ObjectBody, range: ByteRange | null): MapPart {
  const offset = range?.offset ?? 0;
  return {
    kind: "Part",
    body: object.body as unknown as MapPart["body"],
    range: {
      offset,
      length: Math.min(range?.length ?? object.size, object.size - offset),
    },
    size: object.size,
    etag: object.httpEtag,
  };
}

export function createR2MapArchive(bucket: R2Bucket): MapArchive {
  return {
    read: async (range) => {
      try {
        if (range) {
          const stored = await bucket.head(MAP_ARCHIVE_KEY);
          if (stored && range.offset >= stored.size) {
            return { kind: "OutOfRange", size: stored.size };
          }
        }
        const object = await bucket.get(
          MAP_ARCHIVE_KEY,
          range ? { range } : undefined,
        );
        return object ? toPart(object, range) : null;
      } catch (error) {
        throw new SystemError(
          SystemErrorCode.MapStorageError,
          "Failed to read the map",
          error,
        );
      }
    },
  };
}
