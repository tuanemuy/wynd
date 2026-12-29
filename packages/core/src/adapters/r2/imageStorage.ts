import type { R2Bucket } from "@cloudflare/workers-types";
import { SystemError, SystemErrorCode } from "@repo/core/application/errors";
import type { Logger } from "@repo/core/application/ports/logger";
import type { ImageStorage } from "@repo/core/domain/store/ports/imageStorage";
import {
  IMAGE_MAX_BYTES,
  ImageFormat,
  type ImageKey,
} from "@repo/core/domain/store/valueObject";
import { err } from "@repo/core/lib/result";
import { fetchPublic, readAtMost } from "./publicFetch";

const MAX_KEYS = 500;
const TIME_DIGITS = 15;
const COUNT_DIGITS = 6;
const KEY = new RegExp(`^\\d{${TIME_DIGITS}}-\\d{${COUNT_DIGITS}}-[0-9a-f-]+$`);

const timeText = (time: number) => String(time).padStart(TIME_DIGITS, "0");

let last = { time: 0, count: 0 };

/**
 * Starts with the time, so that R2, which lists keys in their own order, lists
 * them in the order they were put. The count orders those of one millisecond.
 */
function newKey(): ImageKey {
  const time = Math.max(Date.now(), last.time);
  last = { time, count: time === last.time ? last.count + 1 : 0 };
  const count = String(last.count).padStart(COUNT_DIGITS, "0");
  return `${timeText(time)}-${count}-${crypto.randomUUID()}` as ImageKey;
}

async function reportingFailure<T>(
  message: string,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw new SystemError(SystemErrorCode.ImageStorageError, message, error);
  }
}

export function createR2ImageStorage(
  bucket: R2Bucket,
  logger: Logger,
  fetcher: typeof fetch = (...args) => fetch(...args),
): ImageStorage {
  const store = async (bytes: Uint8Array, contentType: ImageFormat) => {
    const key = newKey();
    await reportingFailure("Failed to store an image", () =>
      bucket.put(key, bytes, { httpMetadata: { contentType } }),
    );
    return { ok: true, value: key } as const;
  };

  return {
    putFromUrl: async (url) => {
      const response = await fetchPublic(url, fetcher);
      if (!response) return err({ kind: "ImageUnavailable" });
      const body = await readAtMost(response, IMAGE_MAX_BYTES);
      if (body === "unreadable") return err({ kind: "ImageUnavailable" });
      const format = body === "tooLarge" ? null : ImageFormat.detect(body);
      if (body === "tooLarge" || !format) return err({ kind: "InvalidImage" });
      try {
        return await store(body, format);
      } catch (cause) {
        // The callers go on without the picture of an account.
        logger.error("An image from a URL was not stored", { cause });
        return err({ kind: "ImageUnavailable" });
      }
    },
    put: async (bytes, contentType) => {
      const format = ImageFormat.detect(bytes);
      return !format ||
        format !== contentType ||
        bytes.byteLength > IMAGE_MAX_BYTES
        ? err({ kind: "InvalidImage" })
        : store(bytes, format);
    },
    read: (key) =>
      reportingFailure("Failed to read an image", async () => {
        const object = await bucket.get(key);
        return object ? new Uint8Array(await object.arrayBuffer()) : null;
      }),
    publicUrl: (key) => `/images/${encodeURIComponent(key)}`,
    listKeys: async (createdBefore, cursor, limit) => {
      if (!Number.isInteger(limit) || limit < 1 || limit > MAX_KEYS) {
        throw new Error(`The limit must be 1 to ${MAX_KEYS}, but was ${limit}`);
      }
      const end = timeText(createdBefore.getTime());
      const found: ImageKey[] = [];
      let startAfter = cursor ?? undefined;
      let hasMore = true;
      await reportingFailure("Failed to list the images", async () => {
        // One more than asked for tells whether there is a next page.
        while (hasMore && found.length <= limit) {
          const page = await bucket.list({
            limit: limit + 1,
            ...(startAfter === undefined ? {} : { startAfter }),
          });
          for (const { key } of page.objects) {
            startAfter = key;
            // Others, such as those of the seed, were not put by the app.
            if (key < end && KEY.test(key)) found.push(key as ImageKey);
          }
          hasMore =
            page.truncated && startAfter !== undefined && startAfter < end;
        }
      });
      const keys = found.slice(0, limit);
      const next = found.length > limit ? keys.at(-1) : undefined;
      return { keys, nextCursor: next ?? null };
    },
    delete: (key) =>
      reportingFailure("Failed to delete an image", () => bucket.delete(key)),
  };
}
