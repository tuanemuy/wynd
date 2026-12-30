import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useRef } from "react";
import { Account } from "@/components/account/Account";
import { AccountScreen } from "@/components/account/AccountScreen";
import { type Profile, profileOf } from "@/components/account/profile";
import { Deferred } from "@/components/ui/Deferred";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { LoadingCards } from "@/components/ui/LoadingCard";
import { errorResponseMiddleware } from "@/presentation/errorResponseMiddleware";
import { buildHead } from "@/presentation/head";
import { useReconcile } from "@/presentation/reconcile";
import { loadServerDeps } from "@/presentation/serverAction";

/** `null` for a device that is not logged in. */
const loadProfile = createServerFn({ method: "GET" })
  .middleware([errorResponseMiddleware])
  .handler(async (): Promise<Profile | null> => {
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/bookmark/listMySaves"),
    );
    const { currentViewer } = await import("@/presentation/viewer");
    const viewer = await currentViewer(container);
    if (viewer.kind !== "member") return null;
    const { userId, email } = viewer;
    const input = { userId, categories: null };
    return profileOf(email, await module.listMySaves({ container, input }));
  });

export const Route = createFileRoute("/account")({
  validateSearch: ({ link }): { link?: "invalid" } =>
    link === "invalid" ? { link } : {},
  loader: () => ({ profile: loadProfile() }),
  head: ({ match }) => {
    const config = match.context?.config;
    if (!config) return {};
    return buildHead(config, {
      title: `アカウント | ${config.siteName}`,
      path: "/account",
    });
  },
  component: AccountPage,
  errorComponent: AccountFailure,
});

function AccountPage() {
  const { profile } = Route.useLoaderData();
  const { link } = Route.useSearch();
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <AccountScreen heading={heading}>
      <Deferred promise={profile} fallback={<LoadingCards />}>
        {(loaded) => (
          <Account
            profile={loaded}
            linkFailed={link === "invalid"}
            heading={heading}
          />
        )}
      </Deferred>
    </AccountScreen>
  );
}

function AccountFailure() {
  const reload = useReconcile();
  return (
    <AccountScreen>
      <LoadFailure title="Couldn’t load account" onRetry={reload} />
    </AccountScreen>
  );
}
