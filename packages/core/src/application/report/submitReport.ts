import { Report, type ReportKind } from "@repo/core/domain/report/entity";
import { ReportId, type StoreId } from "@repo/core/domain/shared/id";
import { Store } from "@repo/core/domain/store/entity";
import { StoreLocator } from "@repo/core/domain/store/storeLocator";
import type { ServiceArgs } from "../types";

export type SubmitReportResult = Readonly<{
  kind: "Accepted" | "NotReportable" | "NotFound";
}>;

/** Anyone may report an error. Who did is not kept. */
export async function submitReport({
  container: { repositories, clock, idGenerator },
  input: { storeId, kind },
}: ServiceArgs<{
  storeId: StoreId;
  kind: ReportKind;
}>): Promise<SubmitReportResult> {
  const located = await StoreLocator.current(repositories.stores, storeId);
  if (located.kind === "notFound") return { kind: "NotFound" };
  const { store } = located;
  if (!Store.isReportable(store)) return { kind: "NotReportable" };
  await repositories.reports.insert(
    Report.submit(
      ReportId.create(idGenerator.newId()),
      store.id,
      kind,
      clock.now(),
    ),
  );
  return { kind: "Accepted" };
}
