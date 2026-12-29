"use client";

import { useCamera } from "./mapHandle";
import { scaleOf } from "./scale";

export function ScaleBar() {
  const lat = useCamera((map) => Math.round(map.getCenter().lat * 100) / 100);
  const zoom = useCamera((map) => Math.round(map.getZoom() * 20) / 20);
  const { label, width } = scaleOf(lat, zoom);
  return (
    <p
      className="relative h-[17.5px] self-start mt-[15px] pl-[3px] font-latin text-[10px]/[17.17px] tracking-latin whitespace-nowrap text-muted"
      style={{ width }}
    >
      <span className="sr-only">縮尺 </span>
      {label}
      <span className="absolute inset-x-0 bottom-0 h-1 border-x-[1.5px] border-muted" />
      <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-muted" />
    </p>
  );
}
