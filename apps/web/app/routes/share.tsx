import { createFileRoute, redirect } from "@tanstack/react-router";
import { sharedUrl } from "@/components/bookmark/sharedUrl";

/** Where the share menu leads. See `share_target` of the manifest. */
export const Route = createFileRoute("/share")({
  validateSearch: ({ url, text, title }) => ({ url, text, title }),
  beforeLoad: ({ search }) => {
    throw redirect({
      to: "/",
      search: { add: sharedUrl(search) },
      replace: true,
    });
  },
});
