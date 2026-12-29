import type { StoreSummary } from "@repo/core/application/store/adminStoreView";
import type { Notice } from "@/components/bookmark/notice";
import type { closeReportFn, manageStoreFn } from "./action";

type ManageKind = Awaited<ReturnType<typeof manageStoreFn>>["kind"];
type CloseReportKind = Awaited<ReturnType<typeof closeReportFn>>["kind"];
export type OutcomeKind = ManageKind | CloseReportKind;

const close = (message: string): Notice => ({ message, action: "close" });
const reload = (message: string): Notice => ({ message, action: "reload" });

const CHANGED_ELSEWHERE = reload("ほかの人が情報を更新しました");
const NOT_POSSIBLE = reload("この操作はできませんでした");

/** Why an admin can't take the store away, by who runs it. */
const heldBy = (
  { state }: StoreSummary,
  withdrawn: string,
  verified: string,
): Notice => close(state === "withdrawn" ? withdrawn : verified);

export const notRejectable = (store: StoreSummary) =>
  heldBy(
    store,
    "掲載をやめたお店は登録を外せません",
    "本人確認済みのお店は登録を外せません",
  );
export const notMergeable = (store: StoreSummary) =>
  heldBy(
    store,
    "掲載をやめたお店は移せません",
    "本人確認済みのお店は移せません",
  );
const NOT_CLOSABLE = close("掲載をやめたお店は閉店にできません");

/** What to tell of an outcome. `null` where the screen shows it. */
export function noticeOf(
  kind: OutcomeKind | null,
  store: StoreSummary & Readonly<{ links: readonly unknown[] }>,
): Notice | null {
  switch (kind) {
    case null:
      return reload("お店を更新できませんでした");
    case "VersionConflict":
    case "Conflict":
    // Merged into another store, which the screen turns to then.
    case "NotFound":
      return CHANGED_ELSEWHERE;
    case "NotRejectable":
      return notRejectable(store);
    case "NotMergeable":
      return notMergeable(store);
    case "NotClosable":
      return NOT_CLOSABLE;
    case "NotRemovable":
      return close(
        store.links.length === 1
          ? "最後のリンクは外せません"
          : "本人確認に使ったリンクは外せません",
      );
    case "AlreadyClosed":
      return close("この報告はすでに処理されています");
    case "NotRegistrable":
    case "NotAwaitingReview":
    case "NotReopenable":
    case "NotRevocable":
      return NOT_POSSIBLE;
    default:
      return null;
  }
}

/** The screen stays as it is until the person reloads it. */
export const isStale = (kind: OutcomeKind): boolean =>
  kind === "VersionConflict" || kind === "Conflict" || kind === "NotFound";
