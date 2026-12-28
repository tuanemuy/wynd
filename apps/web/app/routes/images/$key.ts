import { getContainer } from "@repo/core/application/di/containerStore";
import type { ImageKey } from "@repo/core/domain/store/valueObject";
import { createFileRoute } from "@tanstack/react-router";

/** What R2 accepts. */
const MAX_KEY_BYTES = 1024;

const emptyResponse = (status: number) => new Response(null, { status });

/** Serves the icons and photos of the stores. See `ImageStorage.publicUrl`. */
export const Route = createFileRoute("/images/$key")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (new TextEncoder().encode(params.key).length > MAX_KEY_BYTES) {
          return emptyResponse(404);
        }
        const { ImageFormat } = await import(
          "@repo/core/domain/store/valueObject"
        );
        const { images, logger } = await getContainer();
        try {
          // A key that was never issued only finds nothing.
          const bytes = await images.read(params.key as ImageKey);
          const type = bytes && ImageFormat.detect(bytes);
          if (!type) return emptyResponse(404);
          return new Response(new Uint8Array(bytes), {
            headers: {
              "Content-Type": type,
              // A key always names the same bytes.
              "Cache-Control": "public, max-age=31536000, immutable",
              "X-Content-Type-Options": "nosniff",
            },
          });
        } catch (error) {
          logger.error("Serving an image failed", { cause: error });
          return emptyResponse(500);
        }
      },
    },
  },
});
