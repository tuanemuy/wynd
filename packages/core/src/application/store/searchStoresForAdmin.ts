import type { AdminActor } from "@repo/core/domain/shared/actor";
import { StoreLink } from "@repo/core/domain/store/valueObject";
import type { ServiceArgs } from "../types";
import { type StoreSummary, toSummary } from "./adminStoreView";

const LIMIT = 20;

/** A pasted URL stands for the link it leads to, however it is written. */
function wordsOf(query: string): string {
  if (!/^\s*https?:\/\//i.test(query)) return query;
  const link = StoreLink.parse(query);
  return link.ok ? link.value.key : query;
}

/** Finds stores in any state by their name or by a link. */
export async function searchStoresForAdmin({
  container: { repositories, images },
  input: { query },
}: ServiceArgs<{ admin: AdminActor; query: string }>): Promise<
  readonly StoreSummary[]
> {
  const stores = await repositories.stores.searchForAdmin(
    wordsOf(query),
    LIMIT,
  );
  return stores.map((store) => toSummary(store, images));
}
