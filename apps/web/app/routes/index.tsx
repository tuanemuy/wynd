import { createFileRoute, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { ExploreHeading } from "@/components/explore/ExploreHeading";
import { Locate } from "@/components/explore/Locate";
import { Nearby } from "@/components/explore/Nearby";
import { formatRange, parseRange } from "@/components/explore/range";
import { nearbyInputSchema } from "@/components/explore/schema";
import {
  DEFAULT_VIEW,
  type ExploreSearch,
  validateExploreSearch,
} from "@/components/explore/search";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { Screen } from "@/components/ui/Screen";
import { ViewSwitch } from "@/components/ui/ViewSwitch";
import { errorResponseMiddleware } from "@/presentation/errorResponseMiddleware";
import { buildHead } from "@/presentation/head";
import { loadServerDeps } from "@/presentation/serverAction";
import { validateInput } from "@/presentation/validator";

const loadNearbyStores = createServerFn({ method: "GET" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(nearbyInputSchema))
  .handler(async ({ data: { range, categories } }) => {
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/store/findStoresNearby"),
    );
    const { GeoBounds, GeoPoint } = await import(
      "@repo/core/domain/shared/geo"
    );
    const bounds = GeoBounds.create(range.bounds);
    const center = GeoPoint.create(range.center);
    if (!bounds.ok || !center.ok) {
      throw new Error("The schema accepted an invalid range");
    }
    return module.findStoresNearby({
      container,
      input: { bounds: bounds.value, center: center.value, categories },
    });
  });

export const Route = createFileRoute("/")({
  validateSearch: validateExploreSearch,
  loaderDeps: ({ search: { range, categories } }) => ({ range, categories }),
  // Coming back from a store reloads the stores behind the shown ones. Changing
  // the view does not.
  shouldReload: ({ cause }) => cause !== "stay",
  loader: ({ deps }) => ({
    stores: deps.range === undefined ? null : loadNearbyStores({ data: deps }),
  }),
  head: ({ match }) => {
    const config = match.context?.config;
    return config ? buildHead(config, { path: "/" }) : {};
  },
  component: ExplorePage,
  errorComponent: ExploreFailure,
});

function useUpdateSearch() {
  const navigate = Route.useNavigate();
  return (change: Partial<ExploreSearch>) =>
    navigate({
      search: (previous) => ({ ...previous, ...change }),
      replace: true,
      resetScroll: false,
    });
}

function ExplorePage() {
  const { stores } = Route.useLoaderData();
  const search = Route.useSearch();
  const update = useUpdateSearch();
  const range = parseRange(search.range);

  return (
    <Screen current="explore">
      <h1 className="sr-only">周辺のお店</h1>
      {range === null || stores === null ? (
        <Locate onLocate={(found) => update({ range: formatRange(found) })} />
      ) : (
        <Nearby
          range={range}
          requestKey={`${search.range}/${search.categories ?? ""}`}
          result={stores}
          view={search.view ?? DEFAULT_VIEW}
          onViewChange={(view) => update({ view })}
        />
      )}
    </Screen>
  );
}

function ExploreFailure() {
  const router = useRouter();
  const search = Route.useSearch();
  const update = useUpdateSearch();
  return (
    <Screen current="explore">
      <h1 className="sr-only">周辺のお店</h1>
      <ExploreHeading
        controls={
          <ViewSwitch
            view={search.view ?? DEFAULT_VIEW}
            onChange={(view) => update({ view })}
          />
        }
      />
      <LoadFailure onRetry={() => router.invalidate()} />
    </Screen>
  );
}
