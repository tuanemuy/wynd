import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { AddStore } from "@/components/admin/AddStore";
import { AdminRequired } from "@/components/admin/AdminRequired";
import { loadListingsFn } from "@/components/admin/action";
import { Listings } from "@/components/admin/Listings";
import { SearchField } from "@/components/admin/SearchField";
import { MAX_PAGES } from "@/components/admin/schema";
import { validateListingsSearch } from "@/components/admin/search";
import { Deferred } from "@/components/ui/Deferred";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { LoadingCards } from "@/components/ui/LoadingCard";
import { WorkScreen } from "@/components/ui/WorkScreen";
import { buildHead } from "@/presentation/head";
import { useReconcile } from "@/presentation/reconcile";

const TITLE = "Listings";
const TO_SURVEYS = (
  <Link
    to="/admin/surveys"
    className="group flex h-11 w-[122px] shrink-0 items-center rounded-card active:opacity-70"
  >
    <span className="flex h-[37px] grow items-center justify-center rounded-card bg-dock text-control text-surface group-hover:bg-selected">
      自動調査
    </span>
  </Link>
);

export const Route = createFileRoute("/admin/")({
  validateSearch: validateListingsSearch,
  loaderDeps: ({ search: { q, pages } }) => ({ q, pages }),
  loader: ({ deps: { q = null, pages = 1 } }) => ({
    listings: loadListingsFn({ data: { query: q, pages } }),
  }),
  head: ({ match }) => {
    const config = match.context?.config;
    if (!config) return {};
    return buildHead(config, {
      title: `確認の一覧 | ${config.siteName}`,
      path: "/admin",
    });
  },
  component: ListingsPage,
  errorComponent: ListingsFailure,
});

function ListingsPage() {
  const { listings } = Route.useLoaderData();
  const { q = "", pages = 1 } = Route.useSearch();
  const navigate = Route.useNavigate();
  const reload = useReconcile();
  const [closings, setClosings] = useState(0);
  const [adding, setAdding] = useState({ open: false, count: 0 });

  const search = (query: string) =>
    navigate({
      search: query === "" ? {} : { q: query },
      replace: true,
      resetScroll: false,
    });
  const searchField = (shown: string | null) => (
    <SearchField
      key={`search-${closings}`}
      // The URL still has the words when the search has just been closed.
      initial={closings === 0 ? q : ""}
      query={q}
      shown={shown}
      onQuery={search}
    />
  );

  return (
    <Deferred
      promise={listings}
      fallback={
        <WorkScreen title={TITLE} action={TO_SURVEYS}>
          {searchField(q)}
          <div className="mt-3">
            <LoadingCards />
          </div>
        </WorkScreen>
      }
    >
      {(result) =>
        result.kind === "Forbidden" ? (
          <AdminRequired title={TITLE} />
        ) : (
          <WorkScreen title={TITLE} action={TO_SURVEYS}>
            {searchField(result.kind === "Search" ? result.query : null)}
            <div className="mt-3">
              <Listings
                result={result}
                onReload={reload}
                onMore={() =>
                  navigate({
                    search: { pages: Math.min(pages + 1, MAX_PAGES) },
                    replace: true,
                    resetScroll: false,
                  })
                }
                onCloseSearch={() => {
                  setClosings(closings + 1);
                  return search("");
                }}
                onAdd={() =>
                  setAdding(({ count }) => ({ open: true, count: count + 1 }))
                }
              />
            </div>
            <AddStore
              // Starts anew each time it opens.
              key={`add-${adding.count}`}
              open={adding.open}
              onClose={() => setAdding({ ...adding, open: false })}
            />
          </WorkScreen>
        )
      }
    </Deferred>
  );
}

function ListingsFailure() {
  const reload = useReconcile();
  return (
    <WorkScreen title={TITLE} action={TO_SURVEYS}>
      <LoadFailure onRetry={reload} />
    </WorkScreen>
  );
}
