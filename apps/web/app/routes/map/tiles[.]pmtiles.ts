import { getContainer } from "@repo/core/application/di/containerStore";
import { createFileRoute } from "@tanstack/react-router";
import { parseByteRange } from "@/presentation/byteRange";

/** Serves the map to MapLibre, which reads it in ranges. See `MapArchive`. */
export const Route = createFileRoute("/map/tiles.pmtiles")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { mapArchive, logger } = await getContainer();
        const range = parseByteRange(request.headers.get("Range"));
        try {
          const part = await mapArchive.read(range);
          if (!part) return new Response(null, { status: 404 });
          if (part.kind === "OutOfRange") {
            return new Response(null, {
              status: 416,
              headers: { "Content-Range": `bytes */${part.size}` },
            });
          }
          const { offset, length } = part.range;
          const headers = new Headers({
            "Content-Type": "application/vnd.pmtiles",
            "Content-Length": String(length),
            "Accept-Ranges": "bytes",
            ETag: part.etag,
            // The archive changes under the same URL.
            "Cache-Control": "public, max-age=3600",
          });
          if (!range) return new Response(part.body, { headers });
          headers.set(
            "Content-Range",
            `bytes ${offset}-${offset + length - 1}/${part.size}`,
          );
          return new Response(part.body, { status: 206, headers });
        } catch (error) {
          logger.error("Serving the map failed", { cause: error });
          return new Response(null, { status: 500 });
        }
      },
    },
  },
});
