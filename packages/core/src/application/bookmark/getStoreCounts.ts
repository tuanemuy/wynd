import type { SaveCounts } from "@repo/core/domain/bookmark/valueObject";
import type { StoreId } from "@repo/core/domain/shared/id";
import { StoreLocator } from "@repo/core/domain/store/storeLocator";
import type { ServiceArgs } from "../types";

export type GetStoreCountsResult =
  | Readonly<{ kind: "Counts"; counts: SaveCounts }>
  | Readonly<{ kind: "NotFound" }>;

export async function getStoreCounts({
  container: { repositories },
  input: { storeId },
}: ServiceArgs<{ storeId: StoreId }>): Promise<GetStoreCountsResult> {
  const located = await StoreLocator.current(repositories.stores, storeId);
  if (located.kind === "notFound") return { kind: "NotFound" };
  const counts = await repositories.saves.countByStore(located.store.id);
  return { kind: "Counts", counts };
}
