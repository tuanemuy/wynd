"use client";

import type { PublicStoreView } from "@repo/core/application/store/getPublicStore";
import { placeNameOf } from "@repo/core/area";
import { useState } from "react";
import { MapLayer } from "@/components/explore/MapLayer";
import type { MapHandle } from "@/components/explore/mapHandle";
import { rangeOver } from "@/components/explore/range";
import { summaryOf } from "@/components/store/category";
import { StoreIcon } from "@/components/store/StoreIcon";
import type { WithPublicIcon } from "@/presentation/publicIcon";

export type PreviewedStore = Pick<
  WithPublicIcon<PublicStoreView>,
  "name" | "category" | "address" | "location" | "iconUrl" | "photoUrl"
> &
  Readonly<{ closed?: boolean }>;

const LOOKS = {
  plain: {
    map: "h-[109px]",
    text: "px-4 pt-[9.7px] pb-[14.7px]",
    name: "text-section",
    summary: "mt-[5px]",
  },
  photo: {
    map: "h-[126px]",
    text: "p-4",
    name: "text-card",
    summary: "mt-1",
  },
} as const;

/** What people see of a store when someone sends them its page. */
export function SharePreview({
  store: { name, category, address, location, iconUrl, photoUrl, closed },
  className = "rounded-20",
}: {
  store: PreviewedStore;
  className?: string;
}) {
  const look = photoUrl === null ? LOOKS.plain : LOOKS.photo;
  return (
    <section
      aria-label="共有プレビュー"
      className={`overflow-hidden bg-surface ${className}`}
    >
      <div className={`flex bg-pale ${look.map}`}>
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
      <div className={look.text}>
        <div className="flex items-center justify-between gap-2">
          <p className={`line-clamp-2 ${look.name} [overflow-wrap:anywhere]`}>
            {name}
          </p>
          <span
            aria-hidden="true"
            className="shrink-0 font-latin text-section font-semibold"
          >
            wynd
          </span>
        </div>
        <p
          className={`${look.summary} truncate text-control text-muted [word-spacing:2.5px]`}
        >
          {closed ? "閉店 · " : ""}
          {summaryOf(category, placeNameOf(address))}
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
