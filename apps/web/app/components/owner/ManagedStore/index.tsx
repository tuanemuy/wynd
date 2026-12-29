"use client";

import { Link } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { stateOf, summaryOfListing } from "@/components/admin/display";
import { areaOf } from "@/components/store/area";
import { StoreShare } from "@/components/store/StoreShare";
import { StoreStateCard } from "@/components/store/StoreStateCard";
import { buttonClass } from "@/components/ui/Button";
import { circleButtonClass } from "@/components/ui/CircleButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DotsIcon, SettingsIcon, ShopIcon } from "@/components/ui/icons";
import { OptionRow } from "@/components/ui/OptionRow";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Sheet } from "@/components/ui/Sheet";
import { WorkScreen } from "@/components/ui/WorkScreen";
import type { ManagedStoreView } from "../managed";
import { BACK } from "../OwnerVerification";
import { SharePreview } from "../SharePreview";

/** What an owner does with the state of the store. */
export type StateChange =
  | "close"
  | "reopen"
  | "withdraw"
  | "restore"
  | "unverify";

const LABELS: Readonly<Record<StateChange, string>> = {
  close: "閉店にする",
  reopen: "営業中に戻す",
  withdraw: "掲載をやめる",
  restore: "掲載を戻す",
  unverify: "本人確認を解除",
};

/** What is asked before a change that takes something away. */
const QUESTIONS = {
  close: {
    title: "閉店にしますか？",
    text: "周辺の検索結果から外れ、ページに「閉店」と表示されます。",
    confirmLabel: LABELS.close,
  },
  withdraw: {
    title: "掲載をやめますか？",
    text: "ページが非公開になります。保存した人のリストには記録が残ります。",
    confirmLabel: LABELS.withdraw,
  },
  unverify: {
    title: "本人確認を解除しますか？",
    text: "公式確認済みの表示と写真が外れます。お店の掲載状態は変わりません。",
    confirmLabel: "解除する",
  },
} as const;
type Asked = keyof typeof QUESTIONS;
const isAsked = (change: StateChange): change is Asked =>
  Object.hasOwn(QUESTIONS, change);

const CHOICES: Readonly<
  Record<
    ManagedStoreView["state"],
    Readonly<{ caption: string; changes: readonly StateChange[] }>
  >
> = {
  listed: {
    caption: "閉店・掲載をやめる・本人確認を解除",
    changes: ["close", "withdraw", "unverify"],
  },
  closed: {
    caption: "営業中に戻す・掲載をやめる",
    changes: ["reopen", "withdraw", "unverify"],
  },
  withdrawn: {
    caption: "掲載を戻す・本人確認を解除",
    changes: ["restore", "unverify"],
  },
};

/** The store of an owner, and what they can do with it. */
export function ManagedStore({
  store,
  handle,
  busy,
  appUrl,
  onChange,
  onTask,
  children,
}: {
  store: ManagedStoreView;
  handle: string;
  busy: boolean;
  appUrl: string;
  onChange: (change: StateChange) => void;
  onTask: (task: "edit" | "photo") => void;
  /** The notices. */
  children: ReactNode;
}) {
  const [choosing, setChoosing] = useState(false);
  const [asked, setAsked] = useState<Asked | null>(null);
  const { id, name, category, address, iconUrl, photoUrl, state } = store;
  const { caption, changes } = CHOICES[state];
  // A review is the work of the admins.
  const { label, tone } = stateOf({ ...store, awaitingReview: false });
  const question = asked && QUESTIONS[asked];

  const choose = (change: StateChange) => {
    setChoosing(false);
    if (isAsked(change)) setAsked(change);
    else onChange(change);
  };
  const changeButton = (change: StateChange) => (
    <button
      key={change}
      type="button"
      aria-busy={busy}
      onClick={() => choose(change)}
      className={`${buttonClass(isAsked(change) ? "secondary" : "primary")} aria-busy:opacity-70`}
    >
      {LABELS[change]}
    </button>
  );
  const openChoices = () => setChoosing(true);

  return (
    <WorkScreen
      title={name}
      titleLang="ja"
      back={BACK}
      action={
        <button
          type="button"
          aria-label="掲載と本人確認のメニュー"
          aria-haspopup="dialog"
          onClick={openChoices}
          className={`${circleButtonClass} shrink-0`}
        >
          <DotsIcon />
        </button>
      }
    >
      <div className="space-y-3">
        <StoreStateCard
          thumbnail={{ category, iconUrl, photoUrl }}
          label={label}
          tone={tone}
          detail={`@${handle}`}
        />
        {state === "withdrawn" ? (
          changeButton("restore")
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/stores/$storeId"
              params={{ storeId: id }}
              className={buttonClass("secondary")}
            >
              ページを見る
            </Link>
            <StoreShare
              trigger="button"
              store={{
                name,
                category,
                area: areaOf(address),
                iconUrl,
                photoUrl,
                closed: state === "closed",
              }}
              url={new URL(`/stores/${encodeURIComponent(id)}`, appUrl).href}
            />
          </div>
        )}
        <section className="space-y-3 pt-3">
          <SectionHeading title="Share preview">
            <button
              type="button"
              onClick={() => onTask("photo")}
              className="-my-2 -mr-3 min-h-11 rounded-12 px-3 text-control text-muted hover:bg-pale active:opacity-70"
            >
              写真を編集
            </button>
          </SectionHeading>
          <SharePreview store={store} />
        </section>
        <OptionRow
          icon={ShopIcon}
          title="基本情報を編集"
          caption="店名・住所・カテゴリー"
          onSelect={() => onTask("edit")}
          look="action"
          tile="small"
        />
        <OptionRow
          icon={SettingsIcon}
          title="掲載と本人確認"
          caption={caption}
          onSelect={openChoices}
          look="action"
          tile="round"
        />
      </div>
      <Sheet
        open={choosing}
        title="掲載と本人確認"
        onClose={() => setChoosing(false)}
      >
        <div className="mt-4 space-y-4">
          <StoreStateCard
            thumbnail={{ category, iconUrl, photoUrl }}
            label={
              stateOf({ ...store, awaitingReview: false, verified: false })
                .label
            }
            tone={null}
            name={name}
            detail={summaryOfListing(store)}
          />
          {changes.map(changeButton)}
        </div>
      </Sheet>
      <ConfirmDialog
        open={question !== null}
        title={question?.title ?? ""}
        confirmLabel={question?.confirmLabel ?? ""}
        onConfirm={() => {
          setAsked(null);
          if (asked) onChange(asked);
        }}
        onCancel={() => setAsked(null)}
      >
        {question?.text}
      </ConfirmDialog>
      {children}
    </WorkScreen>
  );
}
