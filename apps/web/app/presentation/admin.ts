// Only for the server: import it inside a handler.
import type { Container } from "@repo/core/application/di/types";
import { dismissReport } from "@repo/core/application/report/dismissReport";
import { listOpenReports } from "@repo/core/application/report/listOpenReports";
import { listStoreReports } from "@repo/core/application/report/listStoreReports";
import { resolveReport } from "@repo/core/application/report/resolveReport";
import { addStoreByUrl } from "@repo/core/application/store/addStoreByUrl";
import { closeStore } from "@repo/core/application/store/closeStore";
import { editStoreFacts } from "@repo/core/application/store/editStoreFacts";
import { getStoreForAdmin } from "@repo/core/application/store/getStoreForAdmin";
import { listReviewQueue } from "@repo/core/application/store/listReviewQueue";
import { markStoreReviewed } from "@repo/core/application/store/markStoreReviewed";
import { mergeStores } from "@repo/core/application/store/mergeStores";
import { registerStore } from "@repo/core/application/store/registerStore";
import { rejectStore } from "@repo/core/application/store/rejectStore";
import { removeStoreLink } from "@repo/core/application/store/removeStoreLink";
import { reopenStore } from "@repo/core/application/store/reopenStore";
import { revokeStoreOwnership } from "@repo/core/application/store/revokeStoreOwnership";
import { searchStoresForAdmin } from "@repo/core/application/store/searchStoresForAdmin";
import { cancelSurvey } from "@repo/core/application/survey/cancelSurvey";
import { findSurveyAddress } from "@repo/core/application/survey/findSurveyAddress";
import { listSurveys } from "@repo/core/application/survey/listSurveys";
import { startSurvey } from "@repo/core/application/survey/startSurvey";
import { GeoPoint } from "@repo/core/domain/shared/geo";
import { ReportId, StoreId, SurveyId } from "@repo/core/domain/shared/id";
import { StoreLink } from "@repo/core/domain/store/valueObject";
import type {
  ReportClosing,
  StoreCommand,
  SurveyArea,
  SurveyCenter,
} from "@/components/admin/schema";
import { withAdmin } from "./viewer";

/** The items of the first `pages` pages, and whether there are more. */
async function readPages<T>(
  pages: number,
  read: (
    cursor: string | null,
  ) => Promise<Readonly<{ items: readonly T[]; nextCursor: string | null }>>,
) {
  const items: T[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < pages; page++) {
    const next = await read(cursor);
    items.push(...next.items);
    cursor = next.nextCursor;
    if (cursor === null) break;
  }
  return { items, hasMore: cursor !== null };
}

/** What waits for an admin, or the stores that match `query`. */
export function loadListings(
  container: Container,
  { query, pages }: Readonly<{ query: string | null; pages: number }>,
) {
  return withAdmin(container, async (admin) => {
    if (query !== null) {
      const input = { admin, query };
      const stores = await searchStoresForAdmin({ container, input });
      return { kind: "Search" as const, query, stores };
    }
    const [stores, reports] = await Promise.all([
      readPages(pages, async (cursor) => {
        const input = { admin, cursor };
        const page = await listReviewQueue({ container, input });
        return { items: page.stores, nextCursor: page.nextCursor };
      }),
      readPages(pages, async (cursor) => {
        const input = { admin, cursor };
        const page = await listOpenReports({ container, input });
        return { items: page.reports, nextCursor: page.nextCursor };
      }),
    ]);
    return { kind: "Queue" as const, stores, reports };
  });
}

/** A store and its open reports, or the store that it was merged into. */
export function loadListing(container: Container, id: string) {
  return withAdmin(container, async (admin) => {
    const storeId = StoreId.create(id);
    const [result, reports] = await Promise.all([
      getStoreForAdmin({ container, input: { admin, storeId } }),
      listStoreReports({ container, input: { admin, storeId } }),
    ]);
    if (result.kind === "NotFound") return result;
    if (result.kind === "Found") return { ...result, reports };
    const target = await getStoreForAdmin({
      container,
      input: { admin, storeId: result.storeId },
    });
    return target.kind === "Found"
      ? { kind: "Moved" as const, store: target.store }
      : { kind: "NotFound" as const };
  });
}

export function manageStore(container: Container, command: StoreCommand) {
  return withAdmin(container, async (admin) => {
    const opened = {
      storeId: StoreId.create(command.storeId),
      version: command.version,
    };
    const input = { admin, ...opened };
    const manager = { kind: "admin", admin } as const;
    switch (command.action) {
      case "register":
        return registerStore({
          container,
          input: { ...input, facts: command.facts },
        });
      case "review":
        return markStoreReviewed({
          container,
          input: { ...input, facts: command.facts },
        });
      case "edit":
        return editStoreFacts({
          container,
          input: { ...opened, ...command.facts, manager },
        });
      case "reject":
        return rejectStore({ container, input });
      case "close":
        return closeStore({ container, input: { ...opened, manager } });
      case "reopen":
        return reopenStore({ container, input: { ...opened, manager } });
      case "revoke":
        return revokeStoreOwnership({ container, input });
      case "removeLink": {
        const link = StoreLink.parse(command.url);
        if (!link.ok) return { kind: "NotFound" as const };
        return removeStoreLink({
          container,
          input: { ...input, key: link.value.key },
        });
      }
      case "merge":
        return mergeStores({
          container,
          input: {
            admin,
            sourceId: opened.storeId,
            sourceVersion: opened.version,
            targetId: StoreId.create(command.targetId),
            targetVersion: command.targetVersion,
          },
        });
    }
  });
}

export function closeReport(
  container: Container,
  { reportId, how }: ReportClosing,
) {
  return withAdmin(container, async (admin) => {
    const args = {
      container,
      input: { admin, reportId: ReportId.create(reportId) },
    };
    return how === "resolve" ? resolveReport(args) : dismissReport(args);
  });
}

export function addStore(container: Container, url: string) {
  return withAdmin(container, (admin) =>
    addStoreByUrl({ container, input: { admin, url } }),
  );
}

export function loadSurveys(container: Container) {
  return withAdmin(container, async (admin) => ({
    kind: "Surveys" as const,
    surveys: await listSurveys({ container, input: { admin } }),
  }));
}

export function loadSurveyAddress(container: Container, point: SurveyCenter) {
  return withAdmin(container, async (admin) => {
    const center = GeoPoint.create(point);
    const address = center.ok
      ? await findSurveyAddress({
          container,
          input: { admin, center: center.value },
        })
      : null;
    return { kind: "SurveyAddress" as const, address };
  });
}

export function beginSurvey(container: Container, area: SurveyArea) {
  return withAdmin(container, (admin) =>
    startSurvey({ container, input: { admin, ...area } }),
  );
}

export function stopSurvey(container: Container, surveyId: string) {
  return withAdmin(container, (admin) =>
    cancelSurvey({
      container,
      input: { admin, surveyId: SurveyId.create(surveyId) },
    }),
  );
}
