import {
  createFileRoute,
  Link,
  notFound,
  useRouter,
} from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { renderServerComponent } from "@tanstack/react-start/rsc";
import { areaOf } from "@/components/store/area";
import { CATEGORY_DISPLAY } from "@/components/store/category";
import { MovedStore } from "@/components/store/MovedStore";
import { StorePageFrame } from "@/components/store/StorePageFrame";
import { type SharedStore, StoreShare } from "@/components/store/StoreShare";
import { storeParamsSchema } from "@/components/store/schema";
import { buttonClass } from "@/components/ui/Button";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { LoadingCards } from "@/components/ui/LoadingCard";
import { ResultCard } from "@/components/ui/ResultCard";
import { errorResponseMiddleware } from "@/presentation/errorResponseMiddleware";
import { buildHead } from "@/presentation/head";
import { loadServerDeps } from "@/presentation/serverAction";
import { validateInput } from "@/presentation/validator";

const loadStorePage = createServerFn({ method: "GET" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(storeParamsSchema))
  .handler(async ({ data }) => {
    const { StoreId } = await import("@repo/core/domain/shared/id");
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/store/getPublicStore"),
    );
    const { getStoreCounts } = await import(
      "@repo/core/application/bookmark/getStoreCounts"
    );
    const args = {
      container,
      input: { storeId: StoreId.create(data.storeId) },
    };
    const [result, counted] = await Promise.all([
      module.getPublicStore(args),
      getStoreCounts(args),
    ]);
    if (result.kind === "Redirect") {
      return { kind: "Moved" as const, storeId: result.storeId };
    }
    // A store that is not public looks like one that does not exist.
    if (result.kind !== "Public" || counted.kind !== "Counts") throw notFound();

    const { store } = result;
    const { StoreDetail } = await import("@/components/store/StoreDetail");
    const shared: SharedStore = {
      name: store.name,
      category: store.category,
      area: areaOf(store.address),
      iconUrl: store.iconUrl,
      photoUrl: store.photoUrl,
      closed: store.closed,
    };
    return {
      kind: "Public" as const,
      shared,
      // Awaited, because the status and the head of the page depend on it.
      StoreDetail: await renderServerComponent(
        <StoreDetail store={store} counts={counted.counts} />,
      ),
    };
  });

const pathOf = (storeId: string) => `/stores/${encodeURIComponent(storeId)}`;

export const Route = createFileRoute("/stores/$storeId")({
  loader: ({ params }) => loadStorePage({ data: params }),
  head: ({ match, loaderData, params }) => {
    const config = match.context?.config;
    if (!config || !loaderData) return {};
    if (loaderData.kind === "Moved") {
      return buildHead(config, { path: pathOf(loaderData.storeId) });
    }
    const { name, category, area } = loaderData.shared;
    return buildHead(config, {
      title: `${name} | ${config.siteName}`,
      description: `${CATEGORY_DISPLAY[category].label} · ${area}`,
      path: pathOf(params.storeId),
    });
  },
  component: StorePage,
  pendingComponent: () => (
    <StorePageFrame>
      <LoadingCards />
    </StorePageFrame>
  ),
  notFoundComponent: StoreUnavailable,
  errorComponent: StoreFailure,
});

function StorePage() {
  const page = Route.useLoaderData();
  const { storeId } = Route.useParams();
  const { config } = Route.useRouteContext();

  if (page.kind === "Moved") {
    return (
      <StorePageFrame>
        <MovedStore storeId={page.storeId} />
      </StorePageFrame>
    );
  }
  return (
    <StorePageFrame
      actions={
        <StoreShare
          store={page.shared}
          url={new URL(pathOf(storeId), config.appUrl).href}
        />
      }
    >
      {page.StoreDetail}
    </StorePageFrame>
  );
}

function StoreUnavailable() {
  return (
    <StorePageFrame>
      <ResultCard
        title="No places found"
        action={
          <Link to="/" className={buttonClass("primary")}>
            周辺のお店を探す
          </Link>
        }
      >
        掲載が終了したか、リンクが無効です。
      </ResultCard>
    </StorePageFrame>
  );
}

function StoreFailure() {
  const router = useRouter();
  return (
    <StorePageFrame>
      <LoadFailure onRetry={() => router.invalidate()} />
    </StorePageFrame>
  );
}
