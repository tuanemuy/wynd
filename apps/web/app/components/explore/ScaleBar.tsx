"use client";

import { useCamera } from "./mapHandle";
import { scaleOf } from "./scale";

export function ScaleBar() {
  const lat = useCamera((map) => Math.round(map.getCenter().lat * 100) / 100);
  const zoom = useCamera((map) => Math.round(map.getZoom() * 20) / 20);
  const { label, width } = scaleOf(lat, zoom);
  return (
    <p
      className="border-x-[1.5px] border-b-[1.5px] border-muted px-0.5 text-center font-latin text-[10px] leading-3 whitespace-nowrap text-muted"
      style={{ width }}
    >
      <span className="sr-only">縮尺 </span>
      {label}
    </p>
  );
}
