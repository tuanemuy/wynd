import {
  createFileRoute,
  useCanGoBack,
  useRouter,
} from "@tanstack/react-router";
import { loadOwnerPageFn } from "@/components/owner/action";
import { Owner } from "@/components/owner/Owner";
import { VerificationScreen } from "@/components/owner/OwnerVerification";
import { validateOwnerSearch } from "@/components/owner/search";
import { buttonClass } from "@/components/ui/Button";
import { Deferred } from "@/components/ui/Deferred";
import { ClockIcon } from "@/components/ui/icons";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { LoadingCards } from "@/components/ui/LoadingCard";
import { buildHead } from "@/presentation/head";
import { useReconcile } from "@/presentation/reconcile";

export const Route = createFileRoute("/owner/")({
  validateSearch: validateOwnerSearch,
  loaderDeps: ({ search: { store } }) => ({ store }),
  loader: ({ deps: { store = null } }) => ({
    page: loadOwnerPageFn({ data: { storeId: store } }),
  }),
  headers: () => ({ "X-Robots-Tag": "noindex" }),
  head: ({ match }) => {
    const config = match.context?.config;
    if (!config) return {};
    return buildHead(config, {
      title: `店舗ページの編集 | ${config.siteName}`,
      path: "/owner",
    });
  },
  component: OwnerRoute,
  errorComponent: OwnerFailure,
});

function OwnerRoute() {
  const { page } = Route.useLoaderData();
  const { failed = null, task = null } = Route.useSearch();
  const { config } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const reconcile = useReconcile();

  return (
    <Deferred
      promise={page}
      fallback={
        <VerificationScreen>
          <LoadingCards />
          <p aria-hidden="true" className={`${buttonClass("primary")} gap-2`}>
            <ClockIcon />
            お店を確認中…
          </p>
        </VerificationScreen>
      }
    >
      {(loaded) => (
        <Owner
          page={loaded}
          failed={failed}
          task={task}
          appUrl={config.appUrl}
          onTold={() =>
            navigate({
              search: ({ failed: _, ...rest }) => rest,
              replace: true,
            })
          }
          onTask={(next) => navigate({ search: { task: next } })}
          onLeave={() =>
            canGoBack
              ? router.history.back()
              : navigate({ search: {}, replace: true })
          }
          onReopen={async () => {
            await navigate({ search: {}, replace: true });
            await reconcile();
          }}
        />
      )}
    </Deferred>
  );
}

function OwnerFailure() {
  const reload = useReconcile();
  return (
    <VerificationScreen>
      <LoadFailure title="Couldn’t load your place" onRetry={reload} />
    </VerificationScreen>
  );
}
