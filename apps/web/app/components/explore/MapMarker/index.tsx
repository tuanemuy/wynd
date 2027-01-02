"use client";

import { type ReactNode, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useMap } from "../mapHandle";
import type { Location } from "../range";

/** Keeps its content at a place of the map. */
export function MapMarker({
  location: { lat, lng },
  anchor,
  onTop = false,
  children,
}: {
  location: Location;
  /** The point of the content that is at the location. */
  anchor: "bottom" | "center";
  onTop?: boolean;
  children: ReactNode;
}) {
  const { createMarker, map } = useMap();
  const [element] = useState(() => document.createElement("div"));

  // The keys go on moving the map when the pin that had the focus is gone. Ahead
  // of the marker, which takes the focus away with it.
  useLayoutEffect(
    () => () => {
      if (element.contains(document.activeElement)) {
        map.getCanvas().focus({ preventScroll: true });
      }
    },
    [map, element],
  );

  // Before the paint, so that pins that are grouped anew do not flicker.
  useLayoutEffect(() => {
    const marker = createMarker(element, anchor)
      .setLngLat({ lat, lng })
      .addTo(map);
    return () => {
      marker.remove();
    };
  }, [map, createMarker, element, anchor, lat, lng]);

  useLayoutEffect(() => {
    element.style.zIndex = onTop ? "1" : "";
  }, [element, onTop]);

  return createPortal(children, element);
}
