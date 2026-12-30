import type { PreviewContent } from "../valueObject";

/**
 * Draws the preview image of a store: a PNG of 1200x630 with the name, the
 * category, the streets around the location and the mark of wynd. It writes
 * nothing, and draws the same image for the same arguments.
 */
export interface PreviewRenderer {
  /**
   * `photo` is one of the `ImageFormat`s. Bytes that cannot be read are left
   * out. Throws when the streets cannot be read, rather than leave them out.
   */
  render(
    content: PreviewContent,
    photo: Uint8Array | null,
  ): Promise<Uint8Array>;
}
