import { getContainer } from "@repo/core/application/di/containerStore";
import { createFileRoute } from "@tanstack/react-router";
import { storeParamsSchema } from "@/components/store/schema";

const emptyResponse = (status: number) => new Response(null, { status });

/** Serves the preview image that the page of a store names in its head. */
export const Route = createFileRoute("/og/$storeId/$revision")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const input = storeParamsSchema.safeParse(params);
        if (!input.success) return emptyResponse(404);
        const { StoreId } = await import("@repo/core/domain/shared/id");
        const { renderStorePreview } = await import(
          "@repo/core/application/store/renderStorePreview"
        );
        const container = await getContainer();
        try {
          const result = await renderStorePreview({
            container,
            input: {
              storeId: StoreId.create(input.data.storeId),
              revision: params.revision,
            },
          });
          if (result.kind === "NotFound") return emptyResponse(404);
          return new Response(new Uint8Array(result.bytes), {
            headers: {
              "Content-Type": "image/png",
              // Under an old revision, the image goes on changing.
              "Cache-Control": result.current
                ? "public, max-age=31536000, immutable"
                : "public, max-age=300",
              "X-Content-Type-Options": "nosniff",
            },
          });
        } catch (error) {
          container.logger.error("Drawing a preview image failed", {
            cause: error,
          });
          return emptyResponse(500);
        }
      },
    },
  },
});
