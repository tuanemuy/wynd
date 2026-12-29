import { createFileRoute } from "@tanstack/react-router";
import { loadServerDeps } from "@/presentation/serverAction";

/** Sends a store owner to the social service. */
export const Route = createFileRoute("/owner/signin")({
  server: {
    handlers: {
      GET: async () => {
        const { container, module } = await loadServerDeps(
          () => import("@/presentation/owner"),
        );
        return new Response(null, {
          status: 302,
          headers: {
            Location: module.leaveForSignIn(container),
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
