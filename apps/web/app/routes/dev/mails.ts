import { getContainer } from "@repo/core/application/di/containerStore";
import { createFileRoute } from "@tanstack/react-router";

/** The mails to `?to=` that were kept instead of sent, on a local machine. */
export const Route = createFileRoute("/dev/mails")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { mailbox } = await getContainer();
        if (!mailbox) return new Response(null, { status: 404 });
        const to = new URL(request.url).searchParams.get("to") ?? "";
        return Response.json(mailbox.mailsTo(to), {
          headers: { "Cache-Control": "no-store" },
        });
      },
    },
  },
});
