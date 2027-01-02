"use client";

import type { SearchDestinationsResult } from "@repo/core/application/store/searchDestinations";
import { useEffect, useState } from "react";
import { saveStoreFn } from "@/components/bookmark/action";
import { NoticeToast } from "@/components/bookmark/NoticeToast";
import {
  NOT_LOCATED,
  NOT_SAVABLE,
  type Notice,
  SAVED_BEFORE,
} from "@/components/bookmark/notice";
import { useRecords } from "@/components/bookmark/useRecords";
import { type View, ViewSwitch } from "@/components/ui/ViewSwitch";
import { CategoryChips } from "../CategoryChips";
import { CategorySheet } from "../CategorySheet";
import { useCurrentLocation } from "../currentLocation";
import { ChooseLocation, FindingLocation } from "../LocationCards";
import { rememberRange } from "../lastRange";
import { MapView } from "../MapView";
import { NearbySavesContext, type NearbyStores } from "../nearbySaves";
import {
  formatRange,
  type Location,
  parseRange,
  type Range,
  rangeAround,
} from "../range";
import { type Destination, SearchPanel } from "../SearchPanel";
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

export type DestinationsRequest = Readonly<{
  query: string;
  near: Location | null;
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
  /**
   * The stores of the range, or `null` in place of them when they did not load.
   * No promise while there is no range.
   */
  result: Promise<NearbyStores | null> | null;
  onRetry: () => void;
  onChange: (change: ExploreSearchChange) => void;
  findStores: (request: NearbyRequest) => Promise<NearbyStores>;
  findDestinations: (
    request: DestinationsRequest,
  ) => Promise<SearchDestinationsResult>;
}) {
  const [panel, setPanel] = useState<"search" | "categories" | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [fitRequest, setFitRequest] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [retried, setRetried] = useState({ count: 0, result });
  const location = useCurrentLocation();
  const { change, notice, setNotice, pending } = useRecords();
  const range = parseRange(search.range);
  const categories = parseCategories(search.categories) ?? [];
  const filtered = categories.length > 0;

  const goTo = (shown: Range, destination?: Destination) => {
    const store = destination?.store;
    const next = formatRange(shown);
    const hidden = store && filtered && !categories.includes(store.category);
    setNotice(null);
    // The way back to the location keeps the store.
    if (destination) setSelectedId(store?.id ?? null);
    // The map can have been moved away from the same range.
    if (next === search.range) setFitRequest((request) => request + 1);
    onChange({
      range: next,
      place: destination?.name,
      ...(hidden ? { categories: undefined } : {}),
    });
  };
  // A move of the map ends the search for the first range, and leads to one.
  const [tookOver, setTookOver] = useState(false);
  if (tookOver && range !== null) setTookOver(false);
  const firstRange = useFirstRange(range === null && !tookOver, (found) =>
    goTo(found),
  );
  const visit = useVisit(range);

  useEffect(() => {
    const shown = parseRange(search.range);
    if (shown) rememberRange(shown);
  }, [search.range]);

  const shown: Shown =
    range === null || result === null
      ? { kind: firstRange, range: null }
      : {
          kind: "stores",
          range,
          // The one that failed stays until the next one has been asked for.
          result:
            retried.count > 0 && retried.result === result ? WAITING : result,
          requestKey: `${search.range}/${search.categories ?? ""}/${retried.count}`,
          placeKey: `${visit}/${search.categories ?? ""}/${retried.count}`,
          onRetry: () => {
            setRetried({ count: retried.count + 1, result });
            onRetry();
          },
        };

  const place =
    search.place ??
    (location && search.range === formatRange(rangeAround(location))
      ? "現在地の周辺"
      : "選んだ範囲");

  const view = mapFailed ? "list" : (search.view ?? DEFAULT_VIEW);
  const showView = (next: View) => {
    if (next === "map") setMapFailed(false);
    else setSelectedId(null);
    onChange({ view: next });
  };
  const viewSwitch = (
    <ViewSwitch view={view} onChange={showView} compact={view === "map"} />
  );
  const openSearch = () => setPanel("search");
  const filterBy = (chosen: typeof categories) =>
    onChange({ categories: formatCategories(chosen) });
  const chips = filtered ? (
    <div className={view === "map" ? "relative mt-[9.5px]" : "mb-3"}>
      <CategoryChips
        categories={categories}
        onRemove={(category) =>
          filterBy(categories.filter((other) => other !== category))
        }
      />
    </div>
  ) : null;

  const save = (storeId: string) =>
    change({
      target: storeId,
      send: () => saveStoreFn({ data: { storeId } }),
      outcome: (result) => {
        switch (result?.kind) {
          case "Saved":
            return null;
          case "AlreadySaved":
            return SAVED_BEFORE;
          case "NotSavable":
          case "NotFound":
            return NOT_SAVABLE;
          default:
            return NOT_KEPT;
        }
      },
      // The store would vanish before it is read why.
      keepsScreen: ({ kind }) => kind === "NotSavable" || kind === "NotFound",
    });
  const toast = (
    <NoticeToast
      notice={notice}
      onDone={() => setNotice(null)}
      place={view === "map" ? "inline" : "overList"}
    />
  );

  return (
    <NearbySavesContext
      value={{
        adding: pending,
        onSave: save,
        onSaved: () => setNotice(SAVED_BEFORE),
      }}
    >
      <h1 className="sr-only">周辺のお店</h1>
      <div className="pointer-events-none relative z-10">
        <TopBar
          place={search.place}
          categoryCount={categories.length}
          onSearch={openSearch}
          onClear={() => onChange({ place: undefined })}
          onFilter={() => setPanel("categories")}
        />
        {view === "map" ? chips : null}
      </div>
      {view === "map" ? (
        <MapView
          shown={shown}
          filtered={filtered}
          viewSwitch={viewSwitch}
          toast={toast}
          fitRequest={fitRequest}
          visit={visit}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onMoveStart={() => {
            if (range === null) setTookOver(true);
          }}
          onRangeMove={(shown) =>
            onChange({ range: formatRange(shown), place: undefined })
          }
          onLocateStart={() => setNotice(null)}
          onLocate={(found) => goTo(rangeAround(found))}
          onLocateFail={() => setNotice(NOT_LOCATED)}
          onClearFilter={() => filterBy([])}
          onSearch={openSearch}
          onFail={() => {
            setMapFailed(true);
            // The move that was to lead to a range is gone with the map.
            setTookOver(false);
          }}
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
      {view === "map" ? null : toast}
      <SearchPanel
        open={panel === "search"}
        search={(query) =>
          findDestinations({ query, near: range?.center ?? null })
        }
        onClose={() => setPanel(null)}
        onChoose={(chosen) => {
          setPanel(null);
          goTo(rangeAround(chosen.location, chosen.radiusMeters), chosen);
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
    </NearbySavesContext>
  );
}

/**
 * Counts the places that the app went to. Where the person moved the map is
 * still the same one.
 */
function useVisit(range: Range | null): number {
  const shown = range && formatRange(range);
  const [last, setLast] = useState({ shown, visit: 0 });
  if (last.shown !== shown) {
    const moved = range?.zoom !== undefined;
    setLast({ shown, visit: moved ? last.visit : last.visit + 1 });
  }
  return last.visit;
}

const WAITING = new Promise<never>(() => {});

const NOT_KEPT: Notice = { message: "保存に失敗しました", action: "close" };

const findStoresIn =
  (
    range: string,
    findStores: (request: NearbyRequest) => Promise<NearbyStores>,
  ) =>
  async (categories: string | undefined) => {
    const { stores, hasMore } = await findStores({ range, categories });
    return { count: stores.length, hasMore };
  };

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
