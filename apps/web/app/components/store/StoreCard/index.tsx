import type { NearbyStore } from "@repo/core/application/store/findStoresNearby";
import type { ReactNode } from "react";
import { SaveBadge } from "@/components/bookmark/SaveBadge";
import { areaOf } from "@/components/store/area";
import { CATEGORY_DISPLAY, summaryOf } from "@/components/store/category";
import { displayDistance } from "@/components/store/distance";
import { StoreIcon } from "@/components/store/StoreIcon";
import { linkedCardClass, StoreTitle } from "@/components/store/StoreTitle";

type Props = Readonly<{
  store: NearbyStore;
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
  return (
    <article
      className={`${linkedCardClass} ${look === "featured" ? "shadow-raised" : ""}`}
    >
      {store.photoUrl === null ? (
        <PlainCard store={store} />
      ) : look === "compact" ? (
        <PhotoCard store={store} photoUrl={store.photoUrl} />
      ) : (
        <LargePhotoCard store={store} photoUrl={store.photoUrl}>
          {look === "featured" ? (
            <>
              <span className="shrink-0">
                {CATEGORY_DISPLAY[store.category].label}
              </span>
              <span className="truncate">{areaOf(store.address)}</span>
            </>
          ) : (
            <span className="truncate">
              {summaryOf(store.category, areaOf(store.address))}
            </span>
          )}
        </LargePhotoCard>
      )}
      <SaveBadge
        {...save}
        label={
          save.saved ? `${store.name}は保存済み` : `${store.name}を保存する`
        }
        onPhoto={large}
        className={large ? "top-[7px]" : "top-1"}
      />
    </article>
  );
}

type PhotoProps = Readonly<{ store: NearbyStore; photoUrl: string }>;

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
          className="h-[138px] w-full rounded-20 bg-pale object-cover"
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
      <div className="px-[19px] pt-4 pb-3.5">
        <div className="flex items-baseline justify-between gap-4">
          <StoreTitle {...store} className="text-card" />
          <Distance meters={store.distanceMeters} />
        </div>
        <div className="mt-1.5 flex justify-between gap-4 text-meta font-normal text-muted">
          {children}
        </div>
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
      <div className="flex min-w-0 grow flex-col py-1 pr-[5px]">
        <StoreTitle {...store} className="pr-9 text-body-strong" />
        <span className="mt-1 text-meta font-normal text-muted">
          {CATEGORY_DISPLAY[store.category].label}
        </span>
        <div className="mt-auto flex justify-between gap-4 text-meta font-normal text-muted">
          <span className="truncate">{areaOf(store.address)}</span>
          <Distance meters={store.distanceMeters} />
        </div>
      </div>
    </div>
  );
}

function PlainCard({ store }: { store: NearbyStore }) {
  return (
    <div className="flex min-h-[104px] items-center gap-3.5 px-4 py-3">
      <StoreIcon category={store.category} iconUrl={store.iconUrl} />
      <div className="min-w-0 grow">
        <StoreTitle {...store} className="pr-9 text-card" />
        <div className="mt-1.5 flex justify-between gap-4 text-meta font-normal text-muted">
          <span className="truncate">
            {summaryOf(store.category, areaOf(store.address))}
          </span>
          <Distance meters={store.distanceMeters} />
        </div>
      </div>
    </div>
  );
}

function Distance({ meters }: { meters: number }) {
  return (
    <span className="shrink-0 font-latin text-meta font-medium text-muted">
      {displayDistance(meters)}
    </span>
  );
}
