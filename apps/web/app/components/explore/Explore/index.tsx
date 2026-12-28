"use client";

import type { FindStoresNearbyResult } from "@repo/core/application/store/findStoresNearby";
import type { SearchDestinationsResult } from "@repo/core/application/store/searchDestinations";
import { useEffect, useState } from "react";
import { type View, ViewSwitch } from "@/components/ui/ViewSwitch";
import { CategoryChips } from "../CategoryChips";
import { CategorySheet } from "../CategorySheet";
import { useCurrentLocation } from "../currentLocation";
import { ChooseLocation, FindingLocation } from "../LocationCards";
import { rememberRange } from "../lastRange";
import { MapView } from "../MapView";
import { formatRange, parseRange, type Range, rangeAround } from "../range";
import { SearchPanel } from "../SearchPanel";
import { StoreList } from "../StoreList";
import {
  DEFAULT_VIEW,
  type ExploreSearch,
  type ExploreSearchChange,
  formatCategories,
  parseCategories,
} from "../search";
import type { Shown } from "../shown";
import { TopBar } from "../TopBar";
import { useFirstRange } from "../useFirstRange";

export type NearbyRequest = Readonly<{
  range: string;
  categories: string | undefined;
}>;

/**
 * The nearby screen: a range of the world, and the stores in it on a map or as
 * a list. The URL holds what is shown.
 */
export function Explore({
  search,
  result,
  onRetry,
  onChange,
  findStores,
  findDestinations,
}: {
  search: ExploreSearch;
  /** The stores of the range. `null` when they did not load. */
  result: Promise<FindStoresNearbyResult> | null;
  onRetry: () => void;
  onChange: (change: ExploreSearchChange) => void;
  findStores: (request: NearbyRequest) => Promise<FindStoresNearbyResult>;
  findDestinations: (query: string) => Promise<SearchDestinationsResult>;
}) {
  const [panel, setPanel] = useState<"search" | "categories" | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const location = useCurrentLocation();
  const range = parseRange(search.range);
  const categories = parseCategories(search.categories) ?? [];
  const filtered = categories.length > 0;

  const showRange = (shown: Range, place?: string) =>
    onChange({ range: formatRange(shown), place });
  const firstRange = useFirstRange(range === null, showRange);

  useEffect(() => {
    const shown = parseRange(search.range);
    if (shown) rememberRange(shown);
  }, [search.range]);

  const shown: Shown =
    range === null || search.range === undefined
      ? { kind: firstRange, range: null }
      : result === null
        ? { kind: "failed", range, onRetry }
        : {
            kind: "stores",
            range,
            result,
            requestKey: `${search.range}/${search.categories ?? ""}`,
          };

  const place =
    shown.kind === "finding"
      ? "現在地を取得中"
      : shown.kind === "unavailable"
        ? "日本全国"
        : (search.place ??
          (location && search.range === formatRange(rangeAround(location))
            ? "現在地の周辺"
            : "選んだ範囲"));

  const view = mapFailed ? "list" : (search.view ?? DEFAULT_VIEW);
  const showView = (next: View) => {
    if (next === "map") setMapFailed(false);
    onChange({ view: next });
  };
  const viewSwitch = (
    <ViewSwitch view={view} onChange={showView} compact={view === "map"} />
  );
  const openSearch = () => setPanel("search");
  const filterBy = (chosen: typeof categories) =>
    onChange({ categories: formatCategories(chosen) });
  const chips = filtered ? (
    <div className={view === "map" ? "relative mt-[9px]" : "mb-3"}>
      <CategoryChips
        categories={categories}
        onRemove={(category) =>
          filterBy(categories.filter((other) => other !== category))
        }
      />
    </div>
  ) : null;

  return (
    <>
      <h1 className="sr-only">周辺のお店</h1>
      <div className="relative z-10">
        <TopBar
          place={place}
          categoryCount={categories.length}
          onSearch={openSearch}
          onFilter={() => setPanel("categories")}
        />
        {view === "map" ? chips : null}
      </div>
      {view === "map" ? (
        <MapView
          shown={shown}
          filtered={filtered}
          viewSwitch={viewSwitch}
          onRangeChange={showRange}
          onClearFilter={() => filterBy([])}
          onSearch={openSearch}
          onFail={() => setMapFailed(true)}
        />
      ) : shown.range === null ? (
        <div className="mt-4">
          {shown.kind === "finding" ? (
            <FindingLocation />
          ) : (
            <ChooseLocation onSearch={openSearch} />
          )}
        </div>
      ) : (
        <StoreList
          shown={shown}
          place={place}
          filtered={filtered}
          viewSwitch={viewSwitch}
          notice={mapFailed ? <NoMap /> : null}
          chips={chips}
          onClearFilter={() => filterBy([])}
          onShowMap={() => showView("map")}
        />
      )}
      <SearchPanel
        open={panel === "search"}
        search={findDestinations}
        onClose={() => setPanel(null)}
        onChoose={({ name, location: chosen }) => {
          setPanel(null);
          showRange(rangeAround(chosen), name);
        }}
      />
      <CategorySheet
        open={panel === "categories"}
        chosen={categories}
        preview={
          search.range === undefined
            ? null
            : findStoresIn(search.range, findStores)
        }
        onClose={() => setPanel(null)}
        onApply={(chosen) => {
          setPanel(null);
          filterBy(chosen);
        }}
      />
    </>
  );
}

const findStoresIn =
  (
    range: string,
    findStores: (request: NearbyRequest) => Promise<FindStoresNearbyResult>,
  ) =>
  (categories: string | undefined) =>
    findStores({ range, categories });

function NoMap() {
  return (
    <p
      role="status"
      className="mb-3 rounded-20 bg-surface p-4 text-meta font-normal text-muted"
    >
      地図を表示できません。一覧でお店を探せます。
    </p>
  );
}
