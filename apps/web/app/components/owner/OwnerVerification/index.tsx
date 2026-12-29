"use client";

import { areaOf } from "@repo/core/area";
import { type ReactNode, useState, useTransition } from "react";
import { NoticeToast } from "@/components/bookmark/NoticeToast";
import type { Notice } from "@/components/bookmark/notice";
import { submitReportFn } from "@/components/store/action";
import { CATEGORY_DISPLAY, summaryOf } from "@/components/store/category";
import {
  type PreviewedStore,
  SharePreview,
} from "@/components/store/SharePreview";
import { StoreStateCard } from "@/components/store/StoreStateCard";
import { buttonClass } from "@/components/ui/Button";
import { InstagramIcon, ShieldIcon } from "@/components/ui/icons";
import {
  OptionRowContent,
  optionRowClass,
  RowTile,
} from "@/components/ui/OptionRow";
import { useKeptFocus } from "@/components/ui/useKeptFocus";
import { WorkScreen } from "@/components/ui/WorkScreen";
import type { Registration } from "../action";

/** Leaves the app, for the page of the social service. */
export const SIGN_IN_PATH = "/owner/signin";
export const BACK = { to: "/account", label: "アカウントへ" } as const;
/** From a step of the work. */
export const BACK_TO_START = {
  to: "/owner",
  label: "お店へ",
  replace: true,
} as const;

/** The screens before an owner has a store to manage. */
export function VerificationScreen({
  handle = null,
  children,
}: {
  /** `null` while no one signed in. */
  handle?: string | null;
  children: ReactNode;
}) {
  return (
    <WorkScreen title="Owner verification" back={BACK}>
      {handle === null ? null : (
        <a
          href={SIGN_IN_PATH}
          aria-label={`@${handle} Instagramでログイン中。別のアカウントでログインする`}
          className={`${optionRowClass("action")} mb-7`}
        >
          <OptionRowContent
            leading={
              <RowTile plain>
                <InstagramIcon />
              </RowTile>
            }
            title={`@${handle}`}
            caption="Instagramでログイン中"
          />
        </a>
      )}
      <div className="space-y-3">{children}</div>
    </WorkScreen>
  );
}

const TextCard = ({ children }: { children: ReactNode }) => (
  <p className="rounded-20 bg-surface p-5 text-body text-muted">{children}</p>
);

export function SignInCall({ store }: { store: PreviewedStore | null }) {
  return (
    <>
      {store === null ? null : <SharePreview store={store} />}
      <section className="rounded-20 bg-surface p-5">
        <RowTile plain>
          <InstagramIcon />
        </RowTile>
        <p className="mt-3 text-body text-muted">
          店舗ページを編集するには、お店のInstagramアカウントで本人確認してください。
        </p>
      </section>
      <a href={SIGN_IN_PATH} className={buttonClass("primary")}>
        Instagramでログイン
      </a>
      <p className="text-control text-muted">
        ビジネスまたはクリエイターアカウントが必要です。
      </p>
    </>
  );
}

export function VerifyCall({
  handle,
  store,
  busy,
  onVerify,
}: {
  handle: string;
  /** `null` for a store that was withdrawn. */
  store: PreviewedStore | null;
  busy: boolean;
  onVerify: () => void;
}) {
  return (
    <>
      <StoreStateCard
        thumbnail={
          store ?? { category: "other", iconUrl: null, photoUrl: null }
        }
        label="本人確認前"
        tone="muted"
        name={store?.name ?? `@${handle}`}
        detail={
          store === null
            ? "掲載をやめたお店"
            : summaryOf(store.category, areaOf(store.address) ?? store.address)
        }
      />
      <TextCard>
        {store === null
          ? "本人確認が完了すると、お店の掲載を戻せます。"
          : "本人確認が完了すると、お店のページに「公式確認済み」と表示されます。"}
      </TextCard>
      <button
        type="button"
        aria-busy={busy}
        onClick={onVerify}
        className={`${buttonClass("primary")} aria-busy:opacity-70`}
      >
        {busy ? "お店を確認中…" : "本人確認する"}
      </button>
    </>
  );
}

export function RegisterCall({
  handle,
  registration: { name, category, address, iconUrl },
  onOpen,
}: {
  handle: string;
  registration: Registration;
  onOpen: () => void;
}) {
  return (
    <>
      <StoreStateCard
        thumbnail={{ category, iconUrl, photoUrl: null }}
        label="未登録"
        tone="new"
        name={name ?? `@${handle}`}
        detail={
          address === null
            ? `${CATEGORY_DISPLAY[category].label} · 住所未設定`
            : summaryOf(category, areaOf(address) ?? address)
        }
      />
      <TextCard>
        店名・住所・カテゴリーを確認して登録すると、本人確認が完了し、ページが公開されます。
      </TextCard>
      <button type="button" onClick={onOpen} className={buttonClass("primary")}>
        登録内容を確認
      </button>
    </>
  );
}

const REFUSALS = {
  personal: {
    title: "Pro account required",
    text: "Instagramでビジネスまたはクリエイターに切り替え、もう一度お試しください。",
  },
  canceled: {
    title: "Connection canceled",
    text: "お店の本人確認には、Instagramとの連携が必要です。",
  },
  taken: {
    title: "Already verified",
    text: "心当たりがない場合は管理者にお知らせください。",
  },
  unavailable: {
    title: "Instagram unavailable",
    text: "通信環境を確認してから、もう一度お試しください。",
  },
} as const;

export function Refusal({
  reason,
  children,
}: {
  reason: keyof typeof REFUSALS;
  /** What else can be done. */
  children?: ReactNode;
}) {
  const { title, text } = REFUSALS[reason];
  return (
    <>
      <section role="alert" className="rounded-20 bg-surface p-5">
        <span className="flex size-[41.7px] items-center justify-center rounded-999 bg-canvas">
          <ShieldIcon />
        </span>
        <h2
          lang="en"
          className="mt-3 font-latin text-section font-medium tracking-latin"
        >
          {title}
        </h2>
        <p className="mt-3 text-body text-muted">{text}</p>
      </section>
      <a href={SIGN_IN_PATH} className={buttonClass("primary")}>
        本人確認をやり直す
      </a>
      {children}
    </>
  );
}

const TELL_NOTICES: Readonly<Record<string, string>> = {
  Accepted: "管理者に知らせました",
  TooManyReports: "続けて送れません。少し待ってお試しください。",
};

/** Tells the admins that someone else verified the store of the owner. */
export function TellAdmin({ storeId }: { storeId: string }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [sending, startSending] = useTransition();
  useKeptFocus(`${notice === null}`);
  const tell = () => {
    if (sending) return;
    setNotice(null);
    startSending(async () => {
      const result = await submitReportFn({
        data: { storeId, kind: "other" },
      }).catch((error: unknown) => {
        console.error(error);
        return null;
      });
      setNotice({
        message:
          TELL_NOTICES[result?.kind ?? ""] ?? "管理者に知らせられませんでした",
        action: "close",
      });
    });
  };
  return (
    <>
      <button
        type="button"
        aria-busy={sending}
        onClick={tell}
        className={`${buttonClass("secondary")} aria-busy:opacity-70`}
      >
        {sending ? "送信中…" : "管理者に知らせる"}
      </button>
      <NoticeToast
        notice={notice}
        onDone={() => setNotice(null)}
        place="highest"
      />
    </>
  );
}
