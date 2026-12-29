"use client";

import type { MySave } from "@repo/core/application/bookmark/listMySaves";
import type { ReactNode } from "react";
import { MemoRow } from "@/components/bookmark/MemoRow";
import { RecordButton } from "@/components/bookmark/RecordButton";
import { SaveBadge } from "@/components/bookmark/SaveBadge";
import { StoreIcon } from "@/components/store/StoreIcon";
import { linkedCardClass, StoreTitle } from "@/components/store/StoreTitle";
import { CheckInMarkIcon, EditIcon } from "@/components/ui/icons";
import {
  isPublic,
  linkText,
  privateSummaryOf,
  savedSummaryOf,
  titleOf,
} from "../display";

type Props = Readonly<{
  save: MySave;
  busy: boolean;
  onUnsave: () => void;
  onVisit: () => void;
  onMemo: () => void;
}>;

/** One saved store, with what the user keeps about it. */
export function SavedStoreCard({
  large = false,
  ...props
}: Props & {
  /** Shows the photo in full width. */
  large?: boolean;
}) {
  const { store } = props.save;
  if (!isPublic(store)) return <PrivateCard {...props} />;
  const { photoUrl } = store;
  if (photoUrl === null) return <PlainCard {...props} />;
  return large ? (
    <LargeCard {...props} photoUrl={photoUrl} />
  ) : (
    <CompactCard {...props} photoUrl={photoUrl} />
  );
}

type PhotoProps = Props & Readonly<{ photoUrl: string }>;

function LargeCard({ photoUrl, ...props }: PhotoProps) {
  const { store, storeId, memo } = props.save;
  return (
    <article className={`${linkedCardClass} rounded-20`}>
      <img
        src={photoUrl}
        alt=""
        className="h-[138px] w-full rounded-16 bg-pale object-cover"
      />
      <Badge {...props} className="top-2" />
      <div className={memo === null ? "p-4" : "min-h-[110px] p-4"}>
        <StoreTitle id={storeId} name={titleOf(store)} className="text-card" />
        <div className="mt-1.5 flex justify-between gap-4 text-control text-muted">
          <span className="min-w-0 truncate [word-spacing:2.5px]">
            {savedSummaryOf(store)}
          </span>
          <VisitCount {...props} />
        </div>
        <div
          className={`mt-1.5 flex items-center ${memo === null ? "min-h-[13px]" : "min-h-[21px]"}`}
        >
          <Memo memo={memo} className="text-body" />
          <Actions
            {...props}
            className={`-mr-2 ${memo === null ? "-mt-[21.1px] -mb-[9.9px]" : "-my-3"}`}
          />
        </div>
      </div>
    </article>
  );
}

function CompactCard({ photoUrl, ...props }: PhotoProps) {
  const { store, storeId, memo } = props.save;
  return (
    <article
      className={`${linkedCardClass} flex items-center gap-3 rounded-20 p-3 ${memo === null ? "min-h-[134px]" : "min-h-[141px]"}`}
    >
      <img
        src={photoUrl}
        alt=""
        loading="lazy"
        className="h-[110px] w-[98px] shrink-0 rounded-12 bg-pale object-cover"
      />
      <Badge {...props} className="top-1" />
      <div className="flex min-w-0 grow flex-col self-stretch">
        <StoreTitle
          id={storeId}
          name={titleOf(store)}
          className="pr-9 text-body-strong"
        />
        <span className="mt-1 pr-9 text-control text-muted [word-spacing:2.5px]">
          {savedSummaryOf(store)}
        </span>
        <Memo memo={memo} className="mt-1 text-control" />
        <div className="mt-auto -mb-px flex items-center text-control text-muted">
          <span className="grow">
            <VisitCount {...props} />
          </span>
          <Actions {...props} className="-mr-1" />
        </div>
      </div>
    </article>
  );
}

/** A store without a photo. */
function PlainCard(props: Props) {
  const { store, storeId, memo } = props.save;
  return (
    <article
      className={`${linkedCardClass} rounded-20 px-4 pt-3.5 pb-[20.6px]`}
    >
      <Badge {...props} className="top-2" />
      <div className="flex gap-3.5">
        <StoreIcon
          category={store.category}
          iconUrl={store.iconUrl}
          className="mt-0.5"
        />
        <div className="min-w-0 grow">
          <StoreTitle
            id={storeId}
            name={titleOf(store)}
            className="pr-11 text-section"
          />
          <p className="mt-2 text-control text-muted [word-spacing:2.5px]">
            {savedSummaryOf(store)}
          </p>
        </div>
      </div>
      <Memo memo={memo} className="mt-[13px] pr-[43px] text-body" />
      <div
        className={`flex min-h-[18.4px] items-center text-control text-muted ${memo === null ? "mt-[13px]" : "mt-[7.2px]"}`}
      >
        <VisitCount {...props} />
        <Actions {...props} className="-mt-[12.2px] -mr-2 -mb-[13.6px]" />
      </div>
    </article>
  );
}

/** A store without a page: the card is where its link and address are seen. */
function PrivateCard(props: Props) {
  const { save, busy, onUnsave, onVisit, onMemo } = props;
  const { store, visitCount, memo } = save;
  const title = titleOf(store);
  return (
    <article className="rounded-20 bg-surface p-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="min-w-0 text-body-strong [overflow-wrap:anywhere]">
          {title}
        </h2>
        <span className="shrink-0 text-caption text-muted">
          {privateSummaryOf(store)}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 text-control text-muted">
        <a
          href={store.link}
          target="_blank"
          rel="noreferrer"
          className="relative min-w-0 [overflow-wrap:anywhere] before:absolute before:-inset-x-2 before:-inset-y-[13px] hover:underline active:opacity-70"
        >
          {linkText(store)}
        </a>
        <VisitCount {...props} />
      </div>
      {store.address === null ? null : (
        <p className="mt-2 text-meta font-normal [overflow-wrap:anywhere]">
          {store.address}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <RecordButton
          look="saved"
          name={`${title}の保存を解除`}
          busy={busy}
          onSelect={onUnsave}
        />
        <RecordButton
          look={visitCount > 0 ? "visited" : "unvisited"}
          name={`${title}にチェックイン`}
          busy={busy}
          onSelect={onVisit}
        />
      </div>
      <div className="mt-2">
        <MemoRow memo={memo} name={title} onSelect={onMemo} />
      </div>
    </article>
  );
}

function Badge({
  save: { store },
  busy,
  onUnsave,
  className,
}: Props & { className: string }) {
  return (
    <SaveBadge
      label={`${titleOf(store)}の保存を解除`}
      saved
      busy={busy}
      onSelect={onUnsave}
      className={className}
    />
  );
}

function VisitCount({ save: { visitCount } }: Props) {
  return visitCount === 0 ? null : (
    <span className="shrink-0">{visitCount}回チェックイン</span>
  );
}

function Memo({
  memo,
  className = "",
}: {
  memo: string | null;
  className?: string;
}) {
  return (
    <p
      className={`min-w-0 grow text-ink [overflow-wrap:anywhere] empty:hidden ${className}`}
    >
      {memo}
    </p>
  );
}

function Actions({
  save,
  busy,
  onVisit,
  onMemo,
  className,
}: Props & { className: string }) {
  const title = titleOf(save.store);
  return (
    // The buttons are larger than the icons they show.
    <div className={`relative ml-auto flex shrink-0 ${className}`}>
      <IconButton
        label={`${title}にチェックイン`}
        busy={busy}
        onSelect={onVisit}
        className={save.visitCount > 0 ? "text-done" : "text-muted"}
      >
        <CheckInMarkIcon />
      </IconButton>
      <IconButton
        label={`${title}のメモを${save.memo === null ? "書く" : "編集"}`}
        opensDialog
        onSelect={onMemo}
        className="text-muted"
      >
        <EditIcon />
      </IconButton>
    </div>
  );
}

function IconButton({
  label,
  busy = false,
  opensDialog = false,
  onSelect,
  className,
  children,
}: {
  label: string;
  busy?: boolean;
  opensDialog?: boolean;
  onSelect: () => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={busy}
      aria-haspopup={opensDialog ? "dialog" : undefined}
      // The second click of a double click is no second visit.
      onClick={(event) => {
        if (event.detail <= 1) onSelect();
      }}
      className={`flex size-11 items-center justify-center rounded-12 hover:bg-canvas active:opacity-70 ${className}`}
    >
      {children}
    </button>
  );
}
