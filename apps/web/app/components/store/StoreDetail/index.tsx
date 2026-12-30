import type { PublicStoreView } from "@repo/core/application/store/getPublicStore";
import { areaOf } from "@repo/core/area";
import type { SaveCounts } from "@repo/core/domain/bookmark/valueObject";
import {
  MyVisitCount,
  RecordActions,
} from "@/components/bookmark/StoreRecords";
import { summaryOf } from "@/components/store/category";
import { StoreIcon } from "@/components/store/StoreIcon";
import {
  SaveCountIcon,
  VerifiedIcon,
  VisitCountIcon,
} from "@/components/ui/icons";
import type { WithPublicIcon } from "@/presentation/publicIcon";
import { StoreLinks } from "./StoreLinks";

/** The page of a store that is listed or closed. */
export function StoreDetail({
  store,
  counts,
}: {
  store: WithPublicIcon<PublicStoreView>;
  counts: SaveCounts;
}) {
  return (
    <div className="space-y-3 group-data-[saved=true]/page:space-y-2">
      <article className="overflow-hidden rounded-card group-data-[saved=true]/page:rounded-20 bg-surface shadow-card group-data-[saved=true]/page:shadow-none">
        {store.photoUrl === null ? null : (
          <Photo store={store} photoUrl={store.photoUrl} />
        )}
        <div className="px-[18.4px] pt-[14.7px] pb-[14.3px] group-data-[saved=true]/page:p-4">
          {store.photoUrl === null &&
          (store.iconUrl !== null || store.closed) ? (
            <div className="mb-3 flex items-center justify-between">
              <StoreIcon category={store.category} iconUrl={store.iconUrl} />
              {store.closed ? <ClosedLabel /> : null}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <h1 className="min-w-0 text-headline [overflow-wrap:anywhere]">
              {store.name}
            </h1>
            {store.verified ? (
              <p className="flex shrink-0 items-center gap-1 text-caption group-data-[saved=true]/page:mr-2">
                <VerifiedIcon />
                公式確認済み
              </p>
            ) : null}
          </div>
          <p className="mt-[7px] group-data-[saved=true]/page:mt-2 flex flex-wrap justify-between gap-x-4 text-meta group-data-[saved=true]/page:text-control font-normal group-data-[saved=true]/page:font-medium text-muted">
            <span className="[word-spacing:2.5px]">
              {summaryOf(store.category, areaOf(store.address))}
            </span>
            <MyVisitCount />
          </p>
          {store.closed ? (
            <p className="mt-3 group-data-[saved=true]/page:mt-2 text-body">
              このお店は閉店しました。保存した記録は引き続き確認できます。
            </p>
          ) : null}
          {store.bio === null ? null : (
            <p className="mt-3 group-data-[saved=true]/page:mt-2 text-body whitespace-pre-line [overflow-wrap:anywhere]">
              {store.bio}
            </p>
          )}
          <Counts {...counts} />
          <RecordActions name={store.name} />
        </div>
      </article>
      <StoreLinks store={store} />
    </div>
  );
}

function Photo({
  store,
  photoUrl,
}: {
  store: WithPublicIcon<PublicStoreView>;
  photoUrl: string;
}) {
  return (
    <div className="relative">
      <img
        src={photoUrl}
        alt=""
        className="h-[170px] w-full group-data-[saved=true]/page:h-[140px] rounded-16 bg-pale object-cover"
      />
      <StoreIcon
        category={store.category}
        iconUrl={store.iconUrl}
        size="small"
        className="absolute bottom-3.5 left-4 group-data-[saved=true]/page:bottom-4"
      />
      {store.closed ? <ClosedLabel className="absolute top-4 right-4" /> : null}
    </div>
  );
}

function ClosedLabel({ className = "" }: { className?: string }) {
  return (
    <span
      className={`flex h-[37px] items-center rounded-12 bg-dock px-[18px] text-body-strong text-surface ${className}`}
    >
      閉店
    </span>
  );
}

/** A number is there from the first person on. */
function Counts({ saved, visited }: SaveCounts) {
  if (saved === 0 && visited === 0) return null;
  return (
    <ul className="mt-3 group-data-[saved=true]/page:mt-2 flex gap-4 text-control text-muted">
      {saved > 0 ? (
        <li className="flex items-center gap-1">
          <SaveCountIcon />
          <span className="sr-only">保存した人</span>
          {saved}人
        </li>
      ) : null}
      {visited > 0 ? (
        <li className="flex items-center gap-1">
          <VisitCountIcon />
          <span className="sr-only">行った人</span>
          {visited}人
        </li>
      ) : null}
    </ul>
  );
}
