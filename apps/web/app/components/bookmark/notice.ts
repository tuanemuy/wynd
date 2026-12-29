/** What the screen says about an operation, and what can be done next. */
export type Notice = Readonly<{
  message: string;
  action:
    | "close"
    | "reload"
    | "visits"
    | "saves"
    | "retry"
    | "choose"
    | "reopen";
  /** For the actions `retry`, `choose` and `reopen`. */
  retry?: () => void;
}>;

export const NOT_LOCATED: Notice = {
  message: "現在地が使えません。端末の設定で位置情報を許可してください。",
  action: "close",
};
export const SAVED_BEFORE: Notice = {
  message: "すでに保存済みです",
  action: "saves",
};
export const NOT_SAVABLE: Notice = {
  message: "このお店は保存できません",
  action: "reload",
};
export const UNSAVED: Notice = {
  message: "保存を解除しました",
  action: "close",
};
export const UNSAVED_ELSEWHERE: Notice = {
  message: "別の端末で保存が外されました",
  action: "reload",
};
export const NOT_RECORDED: Notice = {
  message: "記録を更新できませんでした",
  action: "reload",
};
export const MEMO_REMOVED: Notice = {
  message: "メモを消しました",
  action: "close",
};
export const SAVED_WITH_VISIT: Notice = {
  message: "保存してチェックインしました",
  action: "visits",
};
/** After a save by URL, of a store without a page. */
export const SAVED_PRIVATELY: Notice = {
  message: "自分のリストに保存しました",
  action: "close",
};
export const visited = (count: number): Notice => ({
  message: `${count}回目のチェックインです`,
  action: "visits",
});
