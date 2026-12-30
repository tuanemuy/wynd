import type { Instant } from "@repo/core/domain/shared/instant";
import type { Result } from "@repo/core/lib/result";
import type { ImageKey } from "../valueObject";

/** Not an `ImageFormat`, over `IMAGE_MAX_BYTES`, or not of its stated type. */
export type InvalidImage = Readonly<{ kind: "InvalidImage" }>;
/** Nothing could be read from the URL. */
export type ImageUnavailable = Readonly<{ kind: "ImageUnavailable" }>;

/**
 * Holds the icons and photos of stores. The storage itself notes when an image
 * was put, and issues a new key each time.
 */
export interface ImageStorage {
  putFromUrl(
    url: string,
  ): Promise<Result<ImageKey, ImageUnavailable | InvalidImage>>;
  put(
    bytes: Uint8Array,
    contentType: string,
  ): Promise<Result<ImageKey, InvalidImage>>;
  /** `null` when the image was never stored or is deleted. */
  read(key: ImageKey): Promise<Uint8Array | null>;
  /**
   * Where anyone can read the image. The app serves it itself, so the URL is a
   * path to resolve against the URL of the app.
   */
  publicUrl(key: ImageKey): string;
  /**
   * The images put before `createdBefore`, in the order they were put. `limit`
   * is 1 to 500. A cursor goes on after the last image it was returned with,
   * also when images were deleted since.
   */
  listKeys(
    createdBefore: Instant,
    cursor: string | null,
    limit: number,
  ): Promise<
    Readonly<{ keys: readonly ImageKey[]; nextCursor: string | null }>
  >;
  /** Does nothing for an image that is not there. */
  delete(key: ImageKey): Promise<void>;
}
