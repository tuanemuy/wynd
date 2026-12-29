import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import type { ComponentProps } from "react";
import { Explore } from "@/components/explore/Explore";
import {
  destinationsInputSchema,
  nearbyInputSchema,
} from "@/components/explore/schema";
import { validateExploreSearch } from "@/components/explore/search";
import { Screen } from "@/components/ui/Screen";
import { errorResponseMiddleware } from "@/presentation/errorResponseMiddleware";
import { buildHead } from "@/presentation/head";
import { useReconcile } from "@/presentation/reconcile";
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
    const { listMySaves } = await import(
      "@repo/core/application/bookmark/listMySaves"
    );
    const { withUser } = await import("@/presentation/viewer");
    const [found, saves] = await Promise.all([
      module.findStoresNearby({
        container,
        input: { bounds: bounds.value, center: center.value, categories },
      }),
      withUser(
        container,
        (userId) =>
          listMySaves({ container, input: { userId, categories: null } }),
        [],
      ),
    ]);
    const shown = new Set<string>(found.stores.map(({ id }) => id));
    const savedIds = saves
      .map(({ storeId }) => storeId)
      .filter((id) => shown.has(id));
    return { ...found, savedIds };
  });

const findDestinations = createServerFn({ method: "GET" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(destinationsInputSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/store/searchDestinations"),
    );
    return module.searchDestinations({ container, input: data });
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

function ExplorePage() {
  const { stores } = Route.useLoaderData();
  return <ExploreScreen result={stores} />;
}

function ExploreFailure() {
  return <ExploreScreen result={null} />;
}

function ExploreScreen({
  result,
}: Pick<ComponentProps<typeof Explore>, "result">) {
  const reload = useReconcile();
  const navigate = Route.useNavigate();
  return (
    <Screen current="explore">
      <Explore
        search={Route.useSearch()}
        result={result}
        onRetry={reload}
        onChange={(change) =>
          navigate({
            search: (previous) =>
              validateExploreSearch({ ...previous, ...change }),
            replace: true,
            resetScroll: false,
          })
        }
        findStores={(request) => loadNearbyStores({ data: request })}
        findDestinations={(query) => findDestinations({ data: { query } })}
      />
    </Screen>
  );
}
