import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { ServiceArgs } from "../types";
import { type StoreSummary, toSummary } from "./adminStoreView";

const LIMIT = 20;

/** Finds stores in any state by their name or by a link. */
export async function searchStoresForAdmin({
  container: { repositories, images },
  input: { query },
}: ServiceArgs<{ admin: AdminActor; query: string }>): Promise<
  readonly StoreSummary[]
> {
  const stores = await repositories.stores.searchForAdmin(query, LIMIT);
  return stores.map((store) => toSummary(store, images));
}
