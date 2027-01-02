import { createFileRoute, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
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
    const { withPublicIcon } = await import("@/presentation/publicIcon");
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
    return { ...found, stores: found.stores.map(withPublicIcon), savedIds };
  });

const findDestinations = createServerFn({ method: "GET" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(destinationsInputSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/store/searchDestinations"),
    );
    const { GeoPoint } = await import("@repo/core/domain/shared/geo");
    const near = data.near && GeoPoint.create(data.near);
    if (near?.ok === false) {
      throw new Error("The schema accepted an invalid location");
    }
    return module.searchDestinations({
      container,
      input: { query: data.query, near: near?.value ?? null },
    });
  });

export const Route = createFileRoute("/")({
  validateSearch: validateExploreSearch,
  loaderDeps: ({ search: { range, categories } }) => ({ range, categories }),
  // Coming back from a store reloads the stores behind the shown ones. Changing
  // the view does not.
  shouldReload: ({ cause }) => cause !== "stay",
  loader: ({ deps }) => ({
    stores:
      deps.range === undefined
        ? null
        : // A failure is a state of the screen: an error component would take
          // the map away.
          loadNearbyStores({ data: deps }).catch((error: unknown) => {
            console.error(error);
            return null;
          }),
  }),
  head: ({ match }) => {
    const config = match.context?.config;
    return config ? buildHead(config, { path: "/" }) : {};
  },
  component: ExplorePage,
});

function ExplorePage() {
  const { stores } = Route.useLoaderData();
  const reload = useReconcile();
  const router = useRouter();
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  // A screen that is still there when the person comes back from a page that had
  // not loaded starts anew, as it does when that page had.
  const [returns, setReturns] = useState(0);
  useEffect(() => {
    let isAway = false;
    return router.history.subscribe(({ location }) => {
      const isHere = location.pathname === Route.fullPath;
      if (isHere && isAway) setReturns((count) => count + 1);
      isAway = !isHere;
    });
  }, [router]);
  return (
    <Screen
      current="explore"
      shared={search.add}
      onSharedDone={() =>
        navigate({
          search: ({ add: _, ...previous }) => previous,
          replace: true,
          resetScroll: false,
        })
      }
    >
      <Explore
        key={returns}
        search={search}
        result={stores}
        onRetry={reload}
        onChange={(change) => {
          // The map can slide on, or the location come, while another page that
          // was opened meanwhile loads.
          if (router.history.location.pathname !== Route.fullPath) return;
          navigate({
            search: (previous) =>
              validateExploreSearch({ ...previous, ...change }),
            replace: true,
            resetScroll: false,
          });
        }}
        findStores={(request) => loadNearbyStores({ data: request })}
        findDestinations={(request) => findDestinations({ data: request })}
      />
    </Screen>
  );
}
