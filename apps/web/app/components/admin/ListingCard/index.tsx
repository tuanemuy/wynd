import type { StoreSummary } from "@repo/core/application/store/adminStoreView";
import { StoreStateCard } from "@/components/store/StoreStateCard";
import { nameOf, stateOf, summaryOfListing } from "../display";

/** What an admin sees of a store, with its state. */
export function ListingCard({
  store,
  look = "dot",
}: {
  store: StoreSummary;
  /** `target` is for the one that another store was merged into. */
  look?: "dot" | "plain" | "target";
}) {
  const { category, iconUrl, photoUrl } = store;
  const { label, tone } = stateOf(store);
  return (
    <StoreStateCard
      thumbnail={{ category, iconUrl, photoUrl }}
      label={look === "target" ? `統合先 · ${label}` : label}
      tone={{ dot: tone, plain: null, target: "muted" as const }[look]}
      name={nameOf(store)}
      detail={summaryOfListing(store)}
    />
  );
}
