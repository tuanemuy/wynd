import { createFileRoute, useRouter } from "@tanstack/react-router";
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
  const router = useRouter();
  const navigate = Route.useNavigate();
  return (
    <Screen current="explore">
      <Explore
        search={Route.useSearch()}
        result={result}
        onRetry={() => router.invalidate()}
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
