import { createFileRoute } from "@tanstack/react-router";
import { AccountScreen } from "@/components/account/AccountScreen";
import { OpenLink } from "@/components/account/OpenLink";
import { buildHead } from "@/presentation/head";

/** Where the link of a mail leads. See `loginUrlOf`. */
export const Route = createFileRoute("/login")({
  validateSearch: ({ token }): { token?: string } =>
    // The router reads a token of digits as a number.
    token === undefined ? {} : { token: String(token) },
  headers: () => ({
    // The URL logs in whoever has it.
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex",
  }),
  head: ({ match }) => {
    const config = match.context?.config;
    if (!config) return {};
    return buildHead(config, {
      title: `ログイン | ${config.siteName}`,
      path: "/login",
    });
  },
  component: LoginPage,
});

function LoginPage() {
  const { token = null } = Route.useSearch();
  return (
    <AccountScreen>
      <OpenLink token={token} />
    </AccountScreen>
  );
}
