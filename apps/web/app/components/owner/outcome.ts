import type { Notice } from "@/components/bookmark/notice";
import { isFactsProblem } from "@/components/store/StoreFactsForm";
import type { runOwnerCommandFn, uploadPhotoFn } from "./action";

export type OutcomeKind =
  | Awaited<ReturnType<typeof runOwnerCommandFn>>["kind"]
  | Awaited<ReturnType<typeof uploadPhotoFn>>["kind"];

export const NOT_AN_IMAGE: Notice = {
  message: "画像の形式やサイズを確認してください",
  action: "close",
};

/** For the screen that asks to sign in again. */
export const SESSION_ENDED: Notice = {
  message: "ログインの期限が切れました",
  action: "close",
};

/** What to tell of an outcome. `null` where the screen shows it. */
export function noticeOf(
  kind: OutcomeKind | null,
  /** Opens the first screen of the owner again. */
  reopen: () => void,
): Notice | null {
  switch (kind) {
    case null:
      return { message: "お店を更新できませんでした", action: "reload" };
    case "VersionConflict":
    case "Conflict":
    case "AlreadyPublished":
      return {
        message: "ほかの人がお店の情報を更新しました",
        action: "reload",
      };
    case "Forbidden":
    case "NotFound":
      return {
        message: "本人確認が解除されました",
        action: "reopen",
        retry: reopen,
      };
    case "InvalidImage":
      return NOT_AN_IMAGE;
    case "NotClosable":
    case "NotReopenable":
    case "NotWithdrawable":
    case "NotWithdrawn":
      return { message: "この操作はできませんでした", action: "reload" };
    default:
      return null;
  }
}

const STALE: ReadonlySet<OutcomeKind> = new Set([
  "VersionConflict",
  "Conflict",
  "AlreadyPublished",
  "Forbidden",
  "NotFound",
]);

/** The screen stays as it is, with what was typed, until the person goes on. */
export const keepsScreen = (kind: OutcomeKind): boolean =>
  STALE.has(kind) || isFactsProblem(kind) || kind === "InvalidImage";
