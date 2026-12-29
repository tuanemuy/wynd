import type { StoreSummary } from "@repo/core/application/store/adminStoreView";
import { StoreThumbnail } from "@/components/store/StoreThumbnail";
import { nameOf, stateOf, summaryOfListing } from "../display";

const DOTS = { done: "bg-done", new: "bg-new", muted: "bg-muted" } as const;

/** A store with its state, at the top of the work on it. */
export function ListingCard({
  store,
  look = "dot",
}: {
  store: StoreSummary;
  /** `target` is for the one that another store was merged into. */
  look?: "dot" | "plain" | "target";
}) {
  const { label, tone } = stateOf(store);
  return (
    <div className="flex min-h-[104px] items-center gap-3 rounded-16 bg-surface p-3">
      <StoreThumbnail
        category={store.category}
        iconUrl={store.iconUrl}
        photoUrl={store.photoUrl}
      />
      <div className="min-w-0 [overflow-wrap:anywhere]">
        {look === "plain" ? (
          <p className="text-caption text-muted">{label}</p>
        ) : (
          <p className="flex items-center gap-1.5 text-control text-muted">
            <span
              className={`size-2 shrink-0 rounded-999 ${DOTS[look === "target" ? "muted" : tone]}`}
            />
            {look === "target" ? `統合先 · ${label}` : label}
          </p>
        )}
        <p className="mt-1 line-clamp-2 text-section">{nameOf(store)}</p>
        <p className="mt-1 text-control text-muted [word-spacing:2.5px]">
          {summaryOfListing(store)}
        </p>
      </div>
    </div>
  );
}
