import type { R2Bucket } from "@cloudflare/workers-types";
import { SystemError, SystemErrorCode } from "@repo/core/application/errors";
import type { ImageStorage } from "@repo/core/domain/store/ports/imageStorage";

export function createR2ImageStorage(bucket: R2Bucket): ImageStorage {
  return {
    read: async (key) => {
      try {
        const object = await bucket.get(key);
        return object ? new Uint8Array(await object.arrayBuffer()) : null;
      } catch (error) {
        throw new SystemError(
          SystemErrorCode.ImageStorageError,
          "Failed to read an image",
          error,
        );
      }
    },
    publicUrl: (key) => `/images/${encodeURIComponent(key)}`,
  };
}
