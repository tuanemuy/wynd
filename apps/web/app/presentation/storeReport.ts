// Only for the server: import it inside a handler.
import type { Container } from "@repo/core/application/di/types";
import { submitReport } from "@repo/core/application/report/submitReport";
import type { ReportKind } from "@repo/core/domain/report/entity";
import { StoreId } from "@repo/core/domain/shared/id";
import { allowsReport } from "./viewer";

/** Takes a report of anyone, as many as an address may send. */
export async function sendReport(
  container: Container,
  { storeId, kind }: Readonly<{ storeId: string; kind: ReportKind }>,
) {
  if (!(await allowsReport(container))) {
    return { kind: "TooManyReports" as const };
  }
  return submitReport({
    container,
    input: { storeId: StoreId.create(storeId), kind },
  });
}
