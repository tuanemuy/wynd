import {
  addProtocol,
  Map as MapLibreMap,
  Marker,
  setWorkerUrl,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import "./map.css";
import { PMTiles, Protocol, ResolvedValueCache } from "pmtiles";
import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import { LocationDot } from "../LocationDot";
import { MapMarker } from "../MapMarker";
import { MapContext, type MapHandle } from "../mapHandle";
import { formatRange, type Location, type Range, rangeShown } from "../range";
import { mapStyle, TILES_SOURCE } from "./style";

setWorkerUrl(workerUrl);
const TILES_URL = `${location.origin}/map/tiles.pmtiles`;
const protocol = new Protocol({ metadata: true });
// The default cache keeps a part that failed to load as failed.
protocol.add(new PMTiles(TILES_URL, new ResolvedValueCache()));
addProtocol("pmtiles", protocol.tile);

const JAPAN: Range["bounds"] = {
  south: 24,
  west: 122.5,
  north: 45.8,
  east: 146.5,
};
const PREVIEW_ZOOM = 15;
const MIN_ZOOM = 2.5;
export const MAX_ZOOM = 19;
const FIT_MS = 600;

const toBounds = ({
  south,
  west,
  north,
  east,
}: Range["bounds"]): [number, number, number, number] => [
  west,
  south,
  west > east ? east + 360 : east,
  north,
];

/** What covers the map, in pixels from its edges. */
type Covered = Readonly<{ top: number; side: number; bottom: number }>;
const NOT_COVERED: Covered = { top: 0, side: 0, bottom: 0 };
/** Of the height. A low screen gives up some of the room for the pins. */
const MAX_COVERED = 0.6;

const paddingOf = (map: MapLibreMap, { top, side, bottom }: Covered) => {
  const { clientHeight } = map.getContainer();
  const share = Math.min(1, (clientHeight * MAX_COVERED) / (top + bottom));
  return {
    top: top * share,
    bottom: bottom * share,
    left: side,
    right: side,
  };
};

/** All that the map shows, whatever covers it. */
const rangeOn = (map: MapLibreMap): Range =>
  rangeShown(map.getCenter(), map.getBounds(), map.getZoom());

function fit(
  map: MapLibreMap,
  range: Range | null,
  covered: Covered,
  duration: number,
): void {
  if (range === null) {
    // With room for the search bar above it and a card below it.
    const { clientHeight } = map.getContainer();
    map.fitBounds(toBounds(JAPAN), {
      padding: {
        top: clientHeight * 0.15,
        bottom: clientHeight * 0.36,
        left: 0,
        right: 0,
      },
      duration,
    });
  } else if (!map.dragPan.isEnabled()) {
    map.jumpTo({
      center: range.center,
      zoom: PREVIEW_ZOOM,
      padding: paddingOf(map, covered),
    });
  } else if (range.zoom !== undefined) {
    // A range that was just taken is where the map is. Rounding would shift it.
    if (formatRange(rangeOn(map)) === formatRange(range)) return;
    map.easeTo({ center: range.center, zoom: range.zoom, duration });
  } else {
    map.fitBounds(toBounds(range.bounds), {
      padding: paddingOf(map, covered),
      maxZoom: MAX_ZOOM,
      duration,
    });
  }
}

type MoveEvent = Readonly<{ originalEvent?: unknown; byPerson?: true }>;

const isByPerson = ({ originalEvent, byPerson }: MoveEvent): boolean =>
  Boolean(originalEvent ?? byPerson);

/** Throws where the browser cannot draw it. */
function createMap(container: HTMLElement, interactive: boolean): MapLibreMap {
  const map = new MapLibreMap({
    container,
    style: mapStyle(`pmtiles://${TILES_URL}`),
    interactive,
    attributionControl: { compact: false },
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    maxPitch: 0,
    dragRotate: false,
    renderWorldCopies: false,
    locale: { "Map.Title": "地図" },
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  if (!interactive) map.dragPan.disable();
  return map;
}

type Props = Readonly<{
  /**
   * Shown when it changes: at its zoom, or else fitted into the part that
   * nothing covers. `null` stands for all of Japan.
   */
  range: Range | null;
  /** Fits the range again when it changes. */
  fitRequest?: number;
  covered?: Covered;
  /** Marked with a dot. */
  location: Location | null;
  interactive?: boolean;
  handle: MapHandle | null;
  onHandle: (handle: MapHandle | null) => void;
  /** The range on the map since the person moved it, until the next fit. */
  onMove?: (shown: Range | null) => void;
  /**
   * The person moved the map to this range, which is to come back as `range`.
   * The map stays where it is then.
   */
  onRangeMove?: (shown: Range) => void;
  /** The person starts to move the map. */
  onMoveStart?: () => void;
  /** The person tapped the map beside the pins. */
  onTap?: () => void;
  /** The map cannot be drawn. */
  onFail: () => void;
}>;

export function MapCanvas({
  range,
  fitRequest = 0,
  covered = NOT_COVERED,
  location,
  interactive = true,
  handle,
  onHandle,
  onMove = () => {},
  onRangeMove = () => {},
  onMoveStart = () => {},
  onTap = () => {},
  onFail,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const provide = useEffectEvent(onHandle);
  const move = useEffectEvent(onMove);
  const moveRange = useEffectEvent(onRangeMove);
  const startMove = useEffectEvent(onMoveStart);
  const tap = useEffectEvent(onTap);
  const fail = useEffectEvent(onFail);
  /** The person is moving the map, or it slides on from that. */
  const isMoving = useRef(false);
  /** The person has moved the map since the last fit. */
  const moved = useRef(false);

  useEffect(() => {
    if (!ref.current) return;
    const map = tryToCreate(ref.current, interactive);
    if (!map) return fail();

    let drawn = false;
    map.on("sourcedata", ({ sourceId, sourceDataType }) => {
      if (sourceId === TILES_SOURCE && sourceDataType === "metadata") {
        drawn = true;
      }
    });
    // A tile that fails later only leaves a gap.
    map.on("error", ({ error }) => {
      if (!drawn) {
        console.error(error);
        fail();
      }
    });
    map.on("click", ({ originalEvent }) => {
      const { target } = originalEvent;
      if (!(target instanceof Element && target.closest("button"))) tap();
    });
    provide({
      map,
      createMarker: (element, anchor) => new Marker({ element, anchor }),
      isMoved: () => moved.current || isMoving.current,
    });
    const fillGaps = () => map.refreshTiles(TILES_SOURCE);
    addEventListener("online", fillGaps);
    // MapLibre only hears of a button that is released on the map.
    const release = (event: MouseEvent) => {
      const { target } = event;
      const isOnMap =
        target instanceof Node && map.getContainer().contains(target);
      if (!isOnMap && map.dragPan.isActive()) {
        map
          .getCanvasContainer()
          .dispatchEvent(new MouseEvent("mouseup", event));
      }
    };
    addEventListener("mouseup", release);
    return () => {
      removeEventListener("mouseup", release);
      removeEventListener("online", fillGaps);
      provide(null);
      map.remove();
    };
  }, [interactive]);

  const map = handle?.map;
  const rangeKey = JSON.stringify(range);
  const fitted = useRef<MapLibreMap>(null);
  // The next move can end before the range of the last one has come back.
  const movedTo = useRef(new Set<string>());
  const fitting = useRef(false);

  const isBack = useEffectEvent(
    () => range !== null && movedTo.current.delete(formatRange(range)),
  );
  const fitRange = useEffectEvent((shown: MapLibreMap, duration: number) => {
    // A move of the person can go on after the hand is off. Where this ends it
    // is not where the map goes.
    fitting.current = true;
    // A hand that only rests on the map would lose it.
    if (isMoving.current || shown.scrollZoom.isActive()) shown.stop();
    fit(shown, range, covered, duration);
    fitting.current = false;
    isMoving.current = false;
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new range or request fits the map again
  useEffect(() => {
    if (!map || isBack()) return;
    fitRange(map, fitted.current === map ? FIT_MS : 0);
    fitted.current = map;
    moved.current = false;
    movedTo.current.clear();
    move(null);
  }, [map, rangeKey, fitRequest]);

  // Not a passive effect: the map still takes the size of the page that it was
  // removed from, and a move that this ends leads nowhere.
  useLayoutEffect(() => {
    if (!map) return;
    const onStart = (event: MoveEvent) => {
      if (fitting.current) return;
      // A single tick of a wheel comes without its event.
      if (isByPerson(event) || map.scrollZoom.isActive()) {
        isMoving.current = true;
        startMove();
      }
      // Any other start leaves a move of the person one: a new size of the map
      // ends it with a move of its own.
    };
    const onEnd = (event: MoveEvent) => {
      if (fitting.current) return;
      const byPerson = isMoving.current || isByPerson(event);
      isMoving.current = false;
      moved.current ||= byPerson;
      if (!moved.current) return;
      const shown = rangeOn(map);
      move(shown);
      if (byPerson) {
        movedTo.current.add(formatRange(shown));
        moveRange(shown);
      }
    };
    map.on("movestart", onStart);
    map.on("moveend", onEnd);
    return () => {
      map.off("movestart", onStart);
      map.off("moveend", onEnd);
    };
  }, [map]);

  const coveredKey = JSON.stringify(covered);
  const refit = useEffectEvent((shown: MapLibreMap) => {
    // What the person moved the map to stays.
    if (!handle?.isMoved()) fitRange(shown, FIT_MS);
  });
  const coveredBy = useRef(coveredKey);
  useEffect(() => {
    if (!map || coveredBy.current === coveredKey) return;
    coveredBy.current = coveredKey;
    refit(map);
  }, [map, coveredKey]);

  return (
    <>
      <div ref={ref} className="size-full" />
      {handle && location ? (
        <MapContext value={handle}>
          <MapMarker location={location} anchor="center">
            <CurrentLocation />
          </MapMarker>
        </MapContext>
      ) : null}
    </>
  );
}

function tryToCreate(
  container: HTMLElement,
  interactive: boolean,
): MapLibreMap | null {
  try {
    return createMap(container, interactive);
  } catch (error) {
    console.error(error);
    return null;
  }
}

function CurrentLocation() {
  return (
    <div
      role="img"
      aria-label="現在地"
      className="pointer-events-none flex size-[38px] items-center justify-center rounded-999 bg-location-area/41"
    >
      <LocationDot />
    </div>
  );
}
