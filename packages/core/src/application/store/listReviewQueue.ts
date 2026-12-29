import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { ServiceArgs } from "../types";
import { type StoreSummary, toSummary } from "./adminStoreView";

const PAGE_SIZE = 50;

export type ReviewQueue = Readonly<{
  /** Oldest first. */
  stores: readonly StoreSummary[];
  nextCursor: string | null;
}>;

export async function listReviewQueue({
  container: { repositories, images },
  input: { cursor },
}: ServiceArgs<{
  admin: AdminActor;
  cursor: string | null;
}>): Promise<ReviewQueue> {
  const { stores, nextCursor } = await repositories.stores.listReviewQueue(
    cursor,
    PAGE_SIZE,
  );
  return {
    stores: stores.map((store) => toSummary(store, images)),
    nextCursor,
  };
}
