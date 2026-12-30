"use client";

import {
  type ComponentProps,
  useEffect,
  useEffectEvent,
  useState,
} from "react";

type MapModule = typeof import("./map");

// The map is only for the browser. It would double the size of the Worker.
const loadMap = (): Promise<MapModule> =>
  import.meta.env.SSR ? new Promise(() => {}) : import("./map");

/** The map, which is loaded with the first one that is shown. */
export function MapLayer(props: ComponentProps<MapModule["MapCanvas"]>) {
  const [loaded, setLoaded] = useState<MapModule | null>(null);
  const fail = useEffectEvent(props.onFail);

  useEffect(() => {
    let active = true;
    loadMap().then(
      (module) => {
        if (active) setLoaded(module);
      },
      (error: unknown) => {
        console.error(error);
        if (active) fail();
      },
    );
    return () => {
      active = false;
    };
  }, []);

  return loaded ? <loaded.MapCanvas {...props} /> : null;
}
