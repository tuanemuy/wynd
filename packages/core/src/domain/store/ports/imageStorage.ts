import type { ImageKey } from "../valueObject";

/** Holds the icons and photos of stores. */
export interface ImageStorage {
  /** `null` when the image was never stored or is deleted. */
  read(key: ImageKey): Promise<Uint8Array | null>;
  /**
   * Where anyone can read the image. The app serves it itself, so the URL is a
   * path to resolve against the URL of the app.
   */
  publicUrl(key: ImageKey): string;
}
