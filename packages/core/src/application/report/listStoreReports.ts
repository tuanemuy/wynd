import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { StoreId } from "@repo/core/domain/shared/id";
import { StoreLocator } from "@repo/core/domain/store/storeLocator";
import type { ServiceArgs } from "../types";
import { type ReportView, toReportView } from "./reportView";

const STORES_PER_CALL = 100;

/** The open reports of a store and of those merged into it, oldest first. */
export async function listStoreReports({
  container: { repositories },
  input: { storeId },
}: ServiceArgs<{ admin: AdminActor; storeId: StoreId }>): Promise<
  readonly ReportView[]
> {
  const { stores, reports } = repositories;
  const located = await StoreLocator.current(stores, storeId);
  if (located.kind === "notFound") return [];
  const { id } = located.store;
  const ids = [id, ...(await stores.listMergedInto(id))];
  const pages = Array.from(
    { length: Math.ceil(ids.length / STORES_PER_CALL) },
    (_, i) => ids.slice(i * STORES_PER_CALL, (i + 1) * STORES_PER_CALL),
  );
  const found = await Promise.all(
    pages.map((page) => reports.listOpenByStores(page)),
  );
  const views = found.flat().map(toReportView);
  return pages.length > 1
    ? views.sort(
        (a, b) =>
          a.createdAt.getTime() - b.createdAt.getTime() ||
          (a.id < b.id ? -1 : 1),
      )
    : views;
}
