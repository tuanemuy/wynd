import type { NearbyStore } from "@repo/core/application/store/findStoresNearby";
import { areaOf } from "@repo/core/area";
import type { ReactNode } from "react";
import { SaveBadge } from "@/components/bookmark/SaveBadge";
import { CATEGORY_DISPLAY, summaryOf } from "@/components/store/category";
import { displayDistance } from "@/components/store/distance";
import { StoreIcon } from "@/components/store/StoreIcon";
import { linkedCardClass, StoreTitle } from "@/components/store/StoreTitle";
import type { WithPublicIcon } from "@/presentation/publicIcon";

type Props = Readonly<{
  store: WithPublicIcon<NearbyStore>;
  /**
   * `featured` stands out, for the first of a list. `filtered` is for the
   * stores of the chosen categories.
   */
  look?: "compact" | "featured" | "filtered";
  save: Readonly<{ saved: boolean; busy: boolean; onSelect: () => void }>;
}>;

/**
 * One store of the nearby screen. The link covers the whole card; what else can
 * be done with the store goes on top of it.
 */
export function StoreCard({ store, look = "compact", save }: Props) {
  const large = store.photoUrl !== null && look !== "compact";
  const shape = `${large ? "rounded-card" : "rounded-20"} ${look === "featured" ? "shadow-card" : ""}`;
  return (
    <article className={`${linkedCardClass} ${shape}`}>
      {store.photoUrl === null ? (
        <PlainCard store={store} />
      ) : look === "compact" ? (
        <PhotoCard store={store} photoUrl={store.photoUrl} />
      ) : look === "featured" ? (
        <FeaturedCard store={store} photoUrl={store.photoUrl} />
      ) : (
        <FilteredCard store={store} photoUrl={store.photoUrl} />
      )}
      <SaveBadge
        {...save}
        label={
          save.saved ? `${store.name}は保存済み` : `${store.name}を保存する`
        }
        className={BADGE_PLACES[store.photoUrl === null ? "plain" : look]}
      />
    </article>
  );
}

const BADGE_PLACES = {
  featured: "top-2 right-[9px]",
  filtered: "top-2.5 right-2.5",
  compact: "top-1.5 right-2",
  plain: "top-2 right-2",
} as const;

type PhotoProps = Readonly<{
  store: WithPublicIcon<NearbyStore>;
  photoUrl: string;
}>;

function FeaturedCard({ store, photoUrl }: PhotoProps) {
  return (
    <LargePhotoCard store={store} photoUrl={photoUrl}>
      <div className="flex justify-between gap-2">
        <StoreTitle {...store} className="text-card" />
        <div className="mt-1 shrink-0">
          <Distance meters={store.distanceMeters} />
        </div>
      </div>
      <div className="mt-[7px] flex justify-between gap-2 text-muted">
        <span className="shrink-0 text-meta font-normal">
          {CATEGORY_DISPLAY[store.category].label}
        </span>
        <Area address={store.address} />
      </div>
    </LargePhotoCard>
  );
}

function FilteredCard({ store, photoUrl }: PhotoProps) {
  return (
    <LargePhotoCard store={store} photoUrl={photoUrl}>
      <div className="flex justify-between gap-2">
        <StoreTitle {...store} className="text-section" />
        <span className="mt-1 shrink-0 text-meta font-normal text-muted">
          {displayDistance(store.distanceMeters)}
        </span>
      </div>
      <p className="mt-[7px] truncate text-meta font-normal text-muted">
        {summaryOf(store.category, areaOf(store.address))}
      </p>
    </LargePhotoCard>
  );
}

function LargePhotoCard({
  store,
  photoUrl,
  children,
}: PhotoProps & Readonly<{ children: ReactNode }>) {
  return (
    <>
      <div className="relative">
        <img
          src={photoUrl}
          alt=""
          className="h-[139px] w-full rounded-16 bg-pale object-cover"
        />
        {store.iconUrl === null ? null : (
          <StoreIcon
            category={store.category}
            iconUrl={store.iconUrl}
            size="small"
            className="absolute bottom-3 left-4"
          />
        )}
      </div>
      <div className="min-h-[81px] px-[18.4px] pt-[14.7px] pb-[14.3px]">
        {children}
      </div>
    </>
  );
}

function PhotoCard({ store, photoUrl }: PhotoProps) {
  return (
    <div className="flex gap-[13px] p-[11px]">
      <div className="relative shrink-0">
        <img
          src={photoUrl}
          alt=""
          loading="lazy"
          className="size-[97px] rounded-12 bg-pale object-cover"
        />
        {store.iconUrl === null ? null : (
          <StoreIcon
            category={store.category}
            iconUrl={store.iconUrl}
            size="small"
            className="absolute bottom-1.5 left-1.5"
          />
        )}
      </div>
      <div className="flex min-w-0 grow flex-col pt-[5px] pr-[5px] pb-[7px]">
        <StoreTitle {...store} className="pr-9 text-body-strong" />
        <span className="mt-[5px] text-meta font-normal text-muted">
          {CATEGORY_DISPLAY[store.category].label}
        </span>
        <div className="mt-auto flex justify-between gap-2 text-muted">
          <Area address={store.address} />
          <Distance meters={store.distanceMeters} />
        </div>
      </div>
    </div>
  );
}

function PlainCard({ store }: { store: WithPublicIcon<NearbyStore> }) {
  return (
    <div className="flex min-h-[104px] items-center gap-3.5 px-4 pt-[22.8px] pb-[25.8px]">
      <StoreIcon
        category={store.category}
        iconUrl={store.iconUrl}
        className="mt-[3px]"
      />
      <div className="min-w-0 grow">
        <StoreTitle {...store} className="pr-11 text-section" />
        <div className="mt-[9px] flex justify-between gap-4 text-control text-muted">
          <span className="truncate [word-spacing:2.5px]">
            {summaryOf(store.category, areaOf(store.address))}
          </span>
          <span className="shrink-0 font-latin tracking-latin">
            {displayDistance(store.distanceMeters)}
          </span>
        </div>
      </div>
    </div>
  );
}

const Area = ({ address }: Pick<NearbyStore, "address">) => (
  <span className="truncate text-control">{areaOf(address)}</span>
);

const Distance = ({ meters }: { meters: number }) => (
  <span className="shrink-0 text-distance text-muted">
    {displayDistance(meters)}
  </span>
);
