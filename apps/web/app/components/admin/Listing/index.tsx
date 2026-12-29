"use client";

import type { ReportView } from "@repo/core/application/report/reportView";
import type {
  AdminStoreView,
  StoreSummary,
} from "@repo/core/application/store/adminStoreView";
import type { StoreLink } from "@repo/core/domain/store/valueObject";
import { type ReactNode, useOptimistic, useRef, useState } from "react";
import { NoticeToast } from "@/components/bookmark/NoticeToast";
import type { Notice } from "@/components/bookmark/notice";
import { useRecords } from "@/components/bookmark/useRecords";
import {
  isFactsProblem,
  StoreFactsForm,
} from "@/components/store/StoreFactsForm";
import { buttonClass } from "@/components/ui/Button";
import { circleButtonClass } from "@/components/ui/CircleButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DotsIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/Sheet";
import { useKeptFocus } from "@/components/ui/useKeptFocus";
import { WorkScreen } from "@/components/ui/WorkScreen";
import { closeReportFn, manageStoreFn } from "../action";
import { nameOf, REPORT_LABELS, stateOf } from "../display";
import { ListingCard } from "../ListingCard";
import { LinkList, ListingView, linkNameOf } from "../ListingView";
import { MergeStore } from "../MergeStore";
import { isStale, noticeOf, notMergeable, notRejectable } from "../outcome";
import type { StoreCommand } from "../schema";
import type { Task } from "../search";

const TASKS = {
  edit: { title: "Edit details", submit: "保存する" },
  register: { title: "Add a place", submit: "登録する" },
  review: { title: "Review details", submit: "レビュー済みにする" },
} as const;

type OwnFields<T> = T extends unknown ? Omit<T, "storeId" | "version"> : never;
type Command = OwnFields<StoreCommand>;

/** What is asked before it is done. */
type Question = Readonly<{
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
}>;

const BACK = { to: "/admin", label: "確認の一覧へ" } as const;

/** The work of an admin on one store. */
export function Listing({
  store,
  reports,
  task,
  query,
  found,
  onTask,
  onLeave,
  onQuery,
}: {
  store: AdminStoreView;
  reports: readonly ReportView[];
  /** The step of the work that is open. `null` for the store itself. */
  task: Task | null;
  query: string;
  found: Readonly<{ query: string; stores: readonly StoreSummary[] }> | null;
  onTask: (task: Task) => void;
  onLeave: () => void;
  onQuery: (query: string) => void;
}) {
  const { change, notice, setNotice, pending } = useRecords();
  const [openSheet, setOpenSheet] = useState<"store" | "links" | null>(null);
  /** The server refused to register the store with what is known of it. */
  const [incomplete, setIncomplete] = useState(false);
  const [question, setQuestion] = useState<Question | null>(null);
  const searchField = useRef<HTMLInputElement>(null);
  const [shownReports, hideReport] = useOptimistic(
    reports,
    (shown, closed: string) => shown.filter(({ id }) => id !== closed),
  );
  const busy = pending.includes(store.id);
  const { label: state } = stateOf(store);
  useKeptFocus(
    [task, state, store.version, shownReports.length, notice === null].join(),
  );
  const name = nameOf(store);

  const openTask = (next: Task) => {
    setNotice(null);
    setOpenSheet(null);
    setIncomplete(false);
    onTask(next);
  };
  const ask = (next: Question) => {
    setNotice(null);
    setOpenSheet(null);
    setQuestion(next);
  };
  const tell = (next: Notice) => {
    setOpenSheet(null);
    setNotice(next);
  };

  const manage = (
    command: Command,
    /** Tells of an outcome in its own way, or `undefined` for the usual one. */
    outcome: (
      kind: Awaited<ReturnType<typeof manageStoreFn>>["kind"],
    ) => Notice | null | undefined = () => undefined,
  ) =>
    change({
      target: store.id,
      send: () =>
        manageStoreFn({
          data: { ...command, storeId: store.id, version: store.version },
        }),
      keepsScreen: ({ kind }) => isStale(kind) || isFactsProblem(kind),
      outcome: (result) => {
        const own = result ? outcome(result.kind) : undefined;
        return own === undefined ? noticeOf(result?.kind ?? null, store) : own;
      },
    });

  const register = () =>
    manage({ action: "register", facts: null }, (kind) => {
      if (kind !== "MissingFacts") return undefined;
      setIncomplete(true);
      onTask("register");
      return null;
    });
  const closeReport = ({ id }: ReportView, how: "resolve" | "dismiss") =>
    change({
      target: id,
      optimistic: () => hideReport(id),
      send: () => closeReportFn({ data: { reportId: id, how } }),
      outcome: (result) => noticeOf(result?.kind ?? null, store),
    });

  const askToReject = () =>
    store.removable
      ? ask({
          title: "登録を見送りますか？",
          text: "お店を「登録しない」に変更します。すでに保存した人の記録は残ります。",
          confirmLabel: "登録しない",
          onConfirm: () => manage({ action: "reject" }),
        })
      : tell(notRejectable(store));
  const openMerge = () =>
    store.removable ? openTask("merge") : tell(notMergeable(store));
  const askToClose = () =>
    ask({
      title: "閉店にしますか？",
      text: `「${name}」のページに閉店と表示し、周辺の検索結果から外します。`,
      confirmLabel: "閉店にする",
      onConfirm: () => manage({ action: "close" }),
    });
  const askToRevoke = () =>
    ask({
      title: "本人確認を外しますか？",
      text: "公式確認済みの表示と写真が外れ、現在の管理者はお店を編集できなくなります。",
      confirmLabel: "外す",
      onConfirm: () => manage({ action: "revoke" }),
    });
  const askToRemove = (link: StoreLink) =>
    ask({
      title: "リンクを外しますか？",
      text: `「${name}」から${linkNameOf(link, store.links)}のリンクを外します。`,
      confirmLabel: "外す",
      onConfirm: () => manage({ action: "removeLink", url: link.url }),
    });
  const askAboutReport = (report: ReportView, how: "resolve" | "dismiss") =>
    ask({
      ...(how === "resolve"
        ? {
            title: "報告を閉じますか？",
            text: `「${REPORT_LABELS[report.kind]}」への対応を完了し、未処理の一覧から外します。`,
            confirmLabel: "処理済みにする",
          }
        : {
            title: "対応せずに閉じますか？",
            text: "お店の情報を変更せず、この報告を未処理の一覧から外します。",
            confirmLabel: "対応しない",
          }),
      onConfirm: () => closeReport(report, how),
    });
  const chooseAgain = (message: string): Notice => ({
    message,
    action: "choose",
    retry: () => searchField.current?.focus(),
  });
  const askToMerge = (target: StoreSummary) =>
    target.id === store.id
      ? tell(chooseAgain("同じお店にはまとめられません"))
      : ask({
          title: "お店をまとめますか？",
          text: `「${name}」のリンクと保存を「${nameOf(target)}」に移します。`,
          confirmLabel: "まとめる",
          onConfirm: () =>
            manage(
              {
                action: "merge",
                targetId: target.id,
                targetVersion: target.version,
              },
              (kind) =>
                kind === "TargetNotFound"
                  ? chooseAgain("まとめる先が見つかりません")
                  : undefined,
            ),
        });

  const action = (
    tone: "primary" | "secondary",
    label: string,
    onSelect: () => void,
  ) => (
    <button
      type="button"
      aria-busy={busy}
      onClick={onSelect}
      className={`${buttonClass(tone)} aria-busy:opacity-70`}
    >
      {label}
    </button>
  );
  const pair = (first: ReactNode, second: ReactNode) => (
    <div className="flex gap-2">
      {first}
      {second}
    </div>
  );
  const revoke = store.verified
    ? action("secondary", "本人確認を外す", askToRevoke)
    : null;
  const nextSteps = (): ReactNode => {
    switch (store.state) {
      case "awaitingConfirmation":
        return pair(
          action("secondary", "登録しない", askToReject),
          action("primary", "登録する", register),
        );
      case "awaitingAddress":
        return pair(
          action("secondary", "登録しない", askToReject),
          action("primary", "入力して登録", () => openTask("register")),
        );
      case "rejected":
        return (
          <>
            {pair(
              action("secondary", "キャンセル", onLeave),
              action("primary", "登録する", register),
            )}
            <p className="text-control text-muted">
              内容を確認してから再登録できます。
            </p>
          </>
        );
      case "closed":
        return (
          <>
            {action("primary", "営業中に戻す", () =>
              manage({ action: "reopen" }),
            )}
            {revoke}
          </>
        );
      case "withdrawn":
        return revoke;
      case "listed":
        if (store.awaitingReview) {
          return (
            <>
              {action("primary", "レビュー済みにする", () =>
                manage({ action: "review", facts: null }),
              )}
              {action("secondary", "編集してレビュー済みにする", () =>
                openTask("review"),
              )}
            </>
          );
        }
        return revoke ?? action("secondary", "お店をまとめる", openMerge);
    }
  };

  const notices = (
    <NoticeToast
      notice={notice}
      onDone={() => setNotice(null)}
      place="bottom"
    />
  );
  const confirmation = (
    <ConfirmDialog
      open={question !== null}
      title={question?.title ?? ""}
      confirmLabel={question?.confirmLabel ?? ""}
      onConfirm={() => {
        setQuestion(null);
        question?.onConfirm();
      }}
      onCancel={() => setQuestion(null)}
    >
      {question?.text}
    </ConfirmDialog>
  );

  if (task === "merge") {
    return (
      <WorkScreen title="Merge places" back={BACK}>
        <MergeStore
          store={store}
          query={query}
          found={found}
          onQuery={onQuery}
          field={searchField}
          busy={busy}
          onChoose={askToMerge}
        />
        {confirmation}
        {notices}
      </WorkScreen>
    );
  }
  if (task !== null) {
    const { title, submit } = TASKS[task];
    const isChosen =
      store.category !== "other" ||
      !["awaitingConfirmation", "awaitingAddress", "rejected"].includes(
        store.state,
      );
    return (
      <WorkScreen
        title={title}
        storeName={task === "register" ? undefined : name}
        back={BACK}
      >
        <StoreFactsForm
          // Starts anew with what someone else changed.
          key={store.version}
          checked={incomplete}
          known={{
            ...store,
            // The one of a store that was never registered may be a guess.
            category: isChosen ? store.category : null,
          }}
          submitLabel={submit}
          busy={busy}
          onSubmit={(facts, refuse) =>
            manage({ action: task, facts }, (kind) => {
              if (isFactsProblem(kind)) {
                refuse(kind);
                return null;
              }
              if (
                kind === "Updated" ||
                kind === "Registered" ||
                kind === "Reviewed"
              ) {
                onLeave();
              }
              return undefined;
            })
          }
          onCancel={onLeave}
        />
        {notices}
      </WorkScreen>
    );
  }
  return (
    <WorkScreen
      title="Listing review"
      back={BACK}
      action={
        <button
          type="button"
          aria-label="掲載の変更"
          aria-haspopup="dialog"
          onClick={() => setOpenSheet("store")}
          className={circleButtonClass}
        >
          <DotsIcon />
        </button>
      }
    >
      <ListingView
        store={store}
        reports={shownReports}
        onEdit={() => openTask("edit")}
        onManageLinks={() => setOpenSheet("links")}
        onCloseReport={askAboutReport}
      >
        {nextSteps()}
      </ListingView>
      <Sheet
        open={openSheet === "store"}
        title="掲載の変更"
        onClose={() => setOpenSheet(null)}
      >
        <div className="mt-4 space-y-4">
          <ListingCard store={store} look="plain" />
          {action("secondary", "お店をまとめる", openMerge)}
          {store.state === "listed" || store.state === "withdrawn"
            ? action("secondary", "閉店にする", askToClose)
            : null}
          {store.state === "rejected"
            ? null
            : action("secondary", "登録しない", askToReject)}
        </div>
      </Sheet>
      <Sheet
        open={openSheet === "links"}
        title="リンクを管理"
        onClose={() => setOpenSheet(null)}
      >
        <div className="mt-4 space-y-4 [&>ul]:space-y-4">
          <LinkList links={store.links} />
          {store.links.length === 1
            ? null
            : store.links.map((link) => (
                <button
                  key={link.key}
                  type="button"
                  onClick={() => askToRemove(link)}
                  className={buttonClass("secondary")}
                >
                  {linkNameOf(link, store.links)}を外す
                </button>
              ))}
        </div>
      </Sheet>
      {confirmation}
      {notices}
    </WorkScreen>
  );
}
