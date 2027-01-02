import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { createContext, use, useSyncExternalStore } from "react";

/**
 * A map that is on the screen, with what its markers are made of. MapLibre
 * itself is only in the part of the code that is loaded with the first map.
 */
export type MapHandle = Readonly<{
  map: MapLibreMap;
  createMarker: (element: HTMLElement, anchor: "bottom" | "center") => Marker;
  /** The person moves the map, or has since it was led somewhere. */
  isMoved: () => boolean;
}>;

export const MapContext = createContext<MapHandle | null>(null);

export function useMap(): MapHandle {
  const handle = use(MapContext);
  if (!handle) throw new Error("There is no map around this component");
  return handle;
}

/** What `read` tells about the map, after every move of it. */
export function useCamera(read: (map: MapLibreMap) => number): number {
  const { map } = useMap();
  return useSyncExternalStore(
    (onChange) => {
      map.on("move", onChange);
      return () => map.off("move", onChange);
    },
    () => read(map),
  );
}

/** The data of an event that moves the map as the person asked for. */
export const BY_PERSON = { byPerson: true } as const;

export type MoveEvent = Readonly<{ originalEvent?: unknown; byPerson?: true }>;

export const isByPerson = ({ originalEvent, byPerson }: MoveEvent): boolean =>
  Boolean(originalEvent ?? byPerson);
