import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { StoreId } from "@repo/core/domain/shared/id";
import type { LiveStore, Store } from "@repo/core/domain/store/entity";
import type { Repositories } from "../di/types";
import { type StoreSummary, toSummary } from "../store/adminStoreView";
import type { ServiceArgs } from "../types";
import { type ReportView, toReportView } from "./reportView";

const PAGE_SIZE = 50;

export type OpenReport = ReportView &
  /** The store as it is now, which is another one after a merge. */
  Readonly<{ store: StoreSummary }>;

export type OpenReports = Readonly<{
  /** Oldest first. */
  reports: readonly OpenReport[];
  nextCursor: string | null;
}>;

async function currentStores(
  { stores }: Repositories,
  ids: readonly StoreId[],
): Promise<(id: StoreId) => LiveStore> {
  const found = await stores.findManyByIds([...new Set(ids)]);
  const targets = await stores.findManyByIds(
    found.flatMap((store) => (store.kind === "merged" ? store.mergedInto : [])),
  );
  const storeOf = new Map(
    [...found, ...targets].map((store): [StoreId, Store] => [store.id, store]),
  );
  return (id) => {
    const store = storeOf.get(id);
    const current =
      store?.kind === "merged" ? storeOf.get(store.mergedInto) : store;
    if (!current || current.kind === "merged") {
      throw new Error(`The store ${id} of a report does not exist`);
    }
    return current;
  };
}

export async function listOpenReports({
  container: { repositories, images },
  input: { cursor },
}: ServiceArgs<{
  admin: AdminActor;
  cursor: string | null;
}>): Promise<OpenReports> {
  const { reports, nextCursor } = await repositories.reports.listOpen(
    cursor,
    PAGE_SIZE,
  );
  const storeOf = await currentStores(
    repositories,
    reports.map(({ storeId }) => storeId),
  );
  return {
    reports: reports.map((report) => ({
      ...toReportView(report),
      store: toSummary(storeOf(report.storeId), images),
    })),
    nextCursor,
  };
}
