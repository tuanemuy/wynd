import { createFileRoute } from "@tanstack/react-router";
import { loadServerDeps } from "@/presentation/serverAction";

/** Where the social service sends the owner back to. See `ownerCallbackUrlOf`. */
export const Route = createFileRoute("/owner/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { container, module } = await loadServerDeps(
          () => import("@/presentation/owner"),
        );
        const failed = await module.returnFromSignIn(
          container,
          new URL(request.url).searchParams,
        );
        return new Response(null, {
          status: 302,
          headers: {
            Location: failed === null ? "/owner" : `/owner?failed=${failed}`,
            "Cache-Control": "no-store",
            // The URL holds the code of the sign-in.
            "Referrer-Policy": "no-referrer",
          },
        });
      },
    },
  },
});
