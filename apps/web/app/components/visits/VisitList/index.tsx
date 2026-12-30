"use client";

import type { MyVisit } from "@repo/core/application/bookmark/listMyVisits";
import { Link } from "@tanstack/react-router";
import { type RefObject, useOptimistic, useState } from "react";
import { deleteVisitFn } from "@/components/bookmark/action";
import { NoRecords } from "@/components/bookmark/NoRecords";
import { NoticeToast } from "@/components/bookmark/NoticeToast";
import { NOT_RECORDED } from "@/components/bookmark/notice";
import { useRecords } from "@/components/bookmark/useRecords";
import { titleOf } from "@/components/saves/display";
import { StoreIcon } from "@/components/store/StoreIcon";
import { buttonClass } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { WithPublicIcon } from "@/presentation/publicIcon";
import {
  displayDateTime,
  displayDay,
  displayMonth,
  displayTime,
} from "../dates";

export type ShownVisit = MyVisit &
  Readonly<{ store: WithPublicIcon<MyVisit["store"]> }>;

/** The visits of the user by month, newest first. Each one can be deleted. */
export function VisitList({
  visits: stored,
  now,
  heading,
}: {
  visits: readonly ShownVisit[];
  now: Date;
  /** Takes the focus when what had it is gone. */
  heading: RefObject<HTMLElement | null>;
}) {
  const [visits, hide] = useOptimistic(
    stored,
    (shown: readonly ShownVisit[], deleted: string) =>
      shown.filter(({ visitId }) => visitId !== deleted),
  );
  const { change, notice, setNotice } = useRecords();
  const [deleting, setDeleting] = useState<ShownVisit | null>(null);

  const remove = ({ visitId, store }: ShownVisit) =>
    change({
      target: visitId,
      optimistic: () => hide(visitId),
      send: () => deleteVisitFn({ data: { storeId: store.id, visitId } }),
      outcome: (result) => {
        switch (result?.kind) {
          case "Deleted":
            return null;
          case "VisitNotFound":
          case "NotSaved":
            return {
              message: "この記録はすでに削除されています",
              action: "reload",
            };
          default:
            return NOT_RECORDED;
        }
      },
      onSettled: () => {
        const { activeElement, body } = document;
        if (!activeElement || activeElement === body) heading.current?.focus();
      },
    });

  return (
    <>
      {visits.length === 0 ? (
        <div className="mt-[19px]">
          <NoRecords
            title="No check-ins yet"
            action={
              <Link to="/saves" className={buttonClass("primary")}>
                保存したお店を見る
              </Link>
            }
          >
            お店のページで後からチェックインできます。
          </NoRecords>
        </div>
      ) : (
        byMonth(visits, now).map(({ month, visits: ofMonth }, index) => (
          <section
            key={month}
            aria-label={month}
            className={index === 0 ? "mt-[19px]" : "mt-3"}
          >
            <div className="flex items-center justify-between">
              <h2
                lang="en"
                className="font-latin text-section font-medium tracking-latin"
              >
                {month}
              </h2>
              <p className="text-meta font-normal">
                {ofMonth.length}回チェックイン
              </p>
            </div>
            <ul className="mt-3 space-y-3">
              {ofMonth.map((visit) => (
                <li key={visit.visitId}>
                  <VisitRow visit={visit} onDelete={() => setDeleting(visit)} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="チェックインを削除"
        confirmLabel="削除する"
        onConfirm={() => {
          if (!deleting) return;
          setDeleting(null);
          remove(deleting);
        }}
        onCancel={() => setDeleting(null)}
      >
        {deleting
          ? `「${titleOf(deleting.store)}」の${displayDay(deleting.visitedAt)} ${displayTime(deleting.visitedAt)}の記録を削除します。お店の保存とメモは残ります。`
          : null}
      </ConfirmDialog>
      <NoticeToast
        notice={notice}
        onDone={() => setNotice(null)}
        place="overList"
      />
    </>
  );
}

type Month = Readonly<{ month: string; visits: ShownVisit[] }>;

function byMonth(visits: readonly ShownVisit[], now: Date): readonly Month[] {
  const months: Month[] = [];
  for (const visit of visits) {
    const month = displayMonth(visit.visitedAt, now);
    const last = months.at(-1);
    if (last?.month === month) last.visits.push(visit);
    else months.push({ month, visits: [visit] });
  }
  return months;
}

function VisitRow({
  visit: { visitedAt, store },
  onDelete,
}: {
  visit: ShownVisit;
  onDelete: () => void;
}) {
  const title = titleOf(store);
  const when = displayDateTime(visitedAt);
  const what = (
    <>
      <span className="line-clamp-2 text-body-strong [overflow-wrap:anywhere]">
        {title}
      </span>
      <time
        dateTime={visitedAt.toISOString()}
        className="mt-1 block text-meta font-normal text-muted"
      >
        {when}
      </time>
    </>
  );
  return (
    <article className="relative flex min-h-[84px] items-center gap-3 rounded-16 bg-surface p-3 has-[a:active]:opacity-70 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-dock has-[a:hover]:bg-pale">
      {store.photoUrl === null ? (
        <StoreIcon
          category={store.category}
          iconUrl={store.iconUrl}
          size="wide"
        />
      ) : (
        <img
          src={store.photoUrl}
          alt=""
          loading="lazy"
          className="size-[60px] shrink-0 rounded-12 bg-pale object-cover"
        />
      )}
      {store.isPublic ? (
        <Link
          to="/stores/$storeId"
          params={{ storeId: store.id }}
          className="min-w-0 grow outline-none after:absolute after:inset-0 after:rounded-16"
        >
          {what}
        </Link>
      ) : (
        <div className="min-w-0 grow">{what}</div>
      )}
      <button
        type="button"
        aria-label={`${title}の${when}のチェックインを削除`}
        aria-haspopup="dialog"
        onClick={onDelete}
        className="relative h-10 w-[60px] shrink-0 rounded-card bg-pale text-control before:absolute before:inset-x-0 before:-inset-y-0.5 hover:bg-canvas active:opacity-70"
      >
        削除
      </button>
    </article>
  );
}
