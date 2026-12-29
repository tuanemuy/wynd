"use client";

import { useState } from "react";
import { MapLayer } from "@/components/explore/MapLayer";
import type { MapHandle } from "@/components/explore/mapHandle";
import { rangeOver } from "@/components/explore/range";
import { placeNameOf } from "@/components/store/area";
import { summaryOf } from "@/components/store/category";
import { StoreIcon } from "@/components/store/StoreIcon";
import type { PreviewedStore } from "../action";

/** What people see of a store when someone sends them its page. */
export function SharePreview({
  store: { name, category, address, location, iconUrl, photoUrl },
}: {
  store: PreviewedStore;
}) {
  return (
    <section
      aria-label="共有プレビュー"
      className="overflow-hidden rounded-20 bg-surface"
    >
      <div className="flex h-[126px] bg-pale">
        {photoUrl === null ? null : (
          <img
            src={photoUrl}
            alt={`${name}の写真`}
            className="h-full w-[54.3%] object-cover"
          />
        )}
        <div className="relative min-w-0 grow">
          <PreviewMap
            key={`${location.lat},${location.lng}`}
            location={location}
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <StoreIcon
              category={category}
              iconUrl={iconUrl}
              size="small"
              className="shadow-raised"
            />
          </span>
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="line-clamp-2 text-card [overflow-wrap:anywhere]">
            {name}
          </p>
          <span
            aria-hidden="true"
            className="shrink-0 font-latin text-section font-semibold"
          >
            wynd
          </span>
        </div>
        <p className="mt-1 truncate text-control text-muted [word-spacing:2.5px]">
          {summaryOf(category, placeNameOf(address) ?? address)}
        </p>
      </div>
    </section>
  );
}

function PreviewMap({ location }: Pick<PreviewedStore, "location">) {
  const [handle, setHandle] = useState<MapHandle | null>(null);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <div aria-hidden="true" inert className="absolute inset-0">
      <MapLayer
        range={rangeOver([location])}
        location={null}
        interactive={false}
        handle={handle}
        onHandle={setHandle}
        onFail={() => setFailed(true)}
      />
    </div>
  );
}
