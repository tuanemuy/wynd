import {
  createFileRoute,
  Link,
  useCanGoBack,
  useRouter,
} from "@tanstack/react-router";
import { AdminRequired } from "@/components/admin/AdminRequired";
import { loadListingFn, loadListingsFn } from "@/components/admin/action";
import { Listing } from "@/components/admin/Listing";
import { ListingCard } from "@/components/admin/ListingCard";
import { validateListingSearch } from "@/components/admin/search";
import { MovedStore } from "@/components/store/MovedStore";
import { buttonClass } from "@/components/ui/Button";
import { Deferred } from "@/components/ui/Deferred";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { LoadingCards } from "@/components/ui/LoadingCard";
import { ResultCard } from "@/components/ui/ResultCard";
import { WorkScreen } from "@/components/ui/WorkScreen";
import { buildHead } from "@/presentation/head";
import { useReconcile } from "@/presentation/reconcile";

const TITLE = "Listing review";
const BACK = { to: "/admin", label: "確認の一覧へ" } as const;

async function loadPage(storeId: string, query: string | null) {
  const [listing, found] = await Promise.all([
    loadListingFn({ data: { storeId } }),
    query === null ? null : loadListingsFn({ data: { query, pages: 1 } }),
  ]);
  return { listing, found: found?.kind === "Search" ? found : null };
}

export const Route = createFileRoute("/admin/stores/$storeId")({
  validateSearch: validateListingSearch,
  loaderDeps: ({ search: { q } }) => ({ q }),
  loader: ({ params: { storeId }, deps: { q = null } }) => ({
    page: loadPage(storeId, q),
  }),
  head: ({ match, params }) => {
    const config = match.context?.config;
    if (!config) return {};
    return buildHead(config, {
      title: `お店の確認 | ${config.siteName}`,
      path: `/admin/stores/${encodeURIComponent(params.storeId)}`,
    });
  },
  component: ListingPage,
  errorComponent: ListingFailure,
});

function ListingPage() {
  const { page } = Route.useLoaderData();
  const { storeId } = Route.useParams();
  const { task = null, q = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const canGoBack = useCanGoBack();

  return (
    <Deferred
      key={storeId}
      promise={page}
      fallback={
        <WorkScreen title={TITLE} back={BACK}>
          <LoadingCards />
        </WorkScreen>
      }
    >
      {({ listing, found }) => {
        switch (listing.kind) {
          case "Forbidden":
            return <AdminRequired title={TITLE} />;
          case "NotFound":
            return (
              <WorkScreen title={TITLE} back={BACK}>
                <ResultCard
                  title="No places found"
                  action={
                    <Link to="/admin" className={buttonClass("primary")}>
                      確認の一覧へ
                    </Link>
                  }
                >
                  リンクが無効です。
                </ResultCard>
              </WorkScreen>
            );
          case "Moved":
            return (
              <WorkScreen title={TITLE} back={BACK}>
                <MovedStore
                  storeId={listing.store.id}
                  to="/admin/stores/$storeId"
                  label="統合先を開いています…"
                >
                  <ListingCard store={listing.store} look="target" />
                </MovedStore>
              </WorkScreen>
            );
          case "Found":
            return (
              <Listing
                store={listing.store}
                reports={listing.reports}
                task={task}
                query={q}
                found={found}
                onTask={(next) => navigate({ search: { task: next } })}
                onLeave={() =>
                  canGoBack
                    ? router.history.back()
                    : task === null
                      ? navigate({ to: "/admin" })
                      : navigate({ search: {}, replace: true })
                }
                onQuery={(query) =>
                  navigate({
                    search: {
                      task: "merge",
                      ...(query === "" ? {} : { q: query }),
                    },
                    replace: true,
                    resetScroll: false,
                  })
                }
              />
            );
        }
      }}
    </Deferred>
  );
}

function ListingFailure() {
  const reload = useReconcile();
  return (
    <WorkScreen title={TITLE} back={BACK}>
      <LoadFailure onRetry={reload} />
    </WorkScreen>
  );
}
