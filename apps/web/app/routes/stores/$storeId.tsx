import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { renderServerComponent } from "@tanstack/react-start/rsc";
import {
  type MyRecord,
  StoreRecords,
} from "@/components/bookmark/StoreRecords";
import { areaOf } from "@/components/store/area";
import { summaryOf } from "@/components/store/category";
import { MovedStore } from "@/components/store/MovedStore";
import { StoreMenu } from "@/components/store/StoreMenu";
import { StorePageFrame } from "@/components/store/StorePageFrame";
import { type SharedStore, StoreShare } from "@/components/store/StoreShare";
import { storeParamsSchema } from "@/components/store/schema";
import { buttonClass } from "@/components/ui/Button";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { LoadingCards } from "@/components/ui/LoadingCard";
import { ResultCard } from "@/components/ui/ResultCard";
import { errorResponseMiddleware } from "@/presentation/errorResponseMiddleware";
import { buildHead } from "@/presentation/head";
import { useReconcile } from "@/presentation/reconcile";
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
    const { getMySave } = await import(
      "@repo/core/application/bookmark/getMySave"
    );
    const { withUser } = await import("@/presentation/viewer");
    const [result, counted, mine] = await Promise.all([
      module.getPublicStore(args),
      getStoreCounts(args),
      withUser(
        container,
        (userId) => getMySave({ container, input: { ...args.input, userId } }),
        { kind: "NotSaved" },
      ),
    ]);
    if (result.kind === "Redirect") {
      return { kind: "Moved" as const, storeId: result.storeId };
    }
    // A store that is not public looks like one that does not exist.
    if (result.kind !== "Public" || counted.kind !== "Counts") throw notFound();

    const { withPublicIcon } = await import("@/presentation/publicIcon");
    const store = withPublicIcon(result.store);
    const { StoreDetail } = await import("@/components/store/StoreDetail");
    const shared: SharedStore = {
      name: store.name,
      category: store.category,
      address: store.address,
      location: store.location,
      iconUrl: store.iconUrl,
      photoUrl: store.photoUrl,
      closed: store.closed,
    };
    const record: MyRecord | null =
      mine.kind === "Saved"
        ? { visitCount: mine.save.visits.length, memo: mine.save.memo }
        : null;
    return {
      kind: "Public" as const,
      shared,
      previewRevision: store.previewRevision,
      record,
      // Awaited, because the status and the head of the page depend on it.
      StoreDetail: await renderServerComponent(
        <StoreDetail store={store} counts={counted.counts} />,
      ),
    };
  });

const previewPathOf = (storeId: string, revision: string) =>
  `/og/${encodeURIComponent(storeId)}/${encodeURIComponent(revision)}`;
const pathOf = (storeId: string) => `/stores/${encodeURIComponent(storeId)}`;

export const Route = createFileRoute("/stores/$storeId")({
  loader: ({ params }) => loadStorePage({ data: params }),
  head: ({ match, loaderData, params }) => {
    const config = match.context?.config;
    if (!config || !loaderData) return {};
    if (loaderData.kind === "Moved") {
      return buildHead(config, {
        path: pathOf(loaderData.storeId),
        // Of no revision, so that nothing keeps the image for long.
        ogImage: previewPathOf(loaderData.storeId, "latest"),
      });
    }
    const { name, category, address } = loaderData.shared;
    return buildHead(config, {
      title: `${name} | ${config.siteName}`,
      description: summaryOf(category, areaOf(address)),
      path: pathOf(params.storeId),
      ogImage: previewPathOf(params.storeId, loaderData.previewRevision),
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
        <div className="flex gap-1.5">
          <StoreShare
            store={page.shared}
            url={new URL(pathOf(storeId), config.appUrl).href}
          />
          <StoreMenu key={storeId} storeId={storeId} name={page.shared.name} />
        </div>
      }
    >
      <StoreRecords
        key={storeId}
        storeId={storeId}
        name={page.shared.name}
        record={page.record}
      >
        {page.StoreDetail}
      </StoreRecords>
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
  const reload = useReconcile();
  return (
    <StorePageFrame>
      <LoadFailure onRetry={reload} />
    </StorePageFrame>
  );
}
