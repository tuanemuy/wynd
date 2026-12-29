"use client";

import { useNavigate, useRouter } from "@tanstack/react-router";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useTransition,
} from "react";
import { useNoticeBoard } from "@/components/bookmark/NoticeBoard";
import { sendRecord } from "@/components/bookmark/sendRecord";
import { buttonClass } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ClockIcon, MapIcon, PersonIcon } from "@/components/ui/icons";
import { OptionRow } from "@/components/ui/OptionRow";
import { useReconcile } from "@/presentation/reconcile";
import { logoutFn } from "../action";
import { ALREADY_LOGGED_IN, LOGOUT_FAILED } from "../notice";
import type { Profile } from "../profile";

export function ProfileCard({
  profile: { email, saveCount, visitCount, memoCount, area },
  linkFailed,
  onLoggedOut,
}: {
  profile: Profile;
  linkFailed: boolean;
  onLoggedOut: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [leaving, startLeaving] = useTransition();
  const isBusy = useRef(false);
  const router = useRouter();
  const navigate = useNavigate();
  const reconcile = useReconcile();
  const showNotice = useNoticeBoard();

  // As when the link of the mail is opened twice. The device is logged in.
  const tellLoggedIn = useEffectEvent(async () => {
    await navigate({ to: "/account", replace: true });
    showNotice(ALREADY_LOGGED_IN);
  });
  useEffect(() => {
    if (linkFailed) void tellLoggedIn();
  }, [linkFailed]);

  const logOut = () => {
    setConfirming(false);
    if (isBusy.current) return;
    isBusy.current = true;
    showNotice(null);
    startLeaving(async () => {
      try {
        await sendRecord(() => logoutFn());
        // Nothing of the account may be shown again.
        router.clearCache();
        await reconcile();
        onLoggedOut();
      } catch (error) {
        console.error(error);
        showNotice(LOGOUT_FAILED);
      }
      isBusy.current = false;
    });
  };

  return (
    <>
      <section
        aria-label="ログイン中のアカウント"
        className="rounded-20 bg-surface p-5"
      >
        <div className="flex min-h-[49px] items-center gap-3">
          <span className="flex size-[41.7px] shrink-0 items-center justify-center rounded-999 bg-canvas">
            <PersonIcon />
          </span>
          <div className="min-w-0">
            <p className="text-control text-muted">ログイン中</p>
            <p className="mt-1 text-card [overflow-wrap:anywhere]">{email}</p>
          </div>
        </div>
        <dl className="mt-3 grid min-h-[73px] grid-cols-3 content-center gap-3 rounded-16 bg-pale p-3 text-center">
          <Count label="保存" value={`${saveCount}件`} />
          <Count label="チェックイン" value={`${visitCount}回`} />
          <Count label="メモ" value={`${memoCount}件`} />
        </dl>
        <p className="mt-3 min-h-[19px] text-meta font-normal text-muted">
          別の端末にも同じ記録を引き継げます。
        </p>
        <button
          type="button"
          onClick={() => setConfirming(true)}
          aria-busy={leaving}
          className={`${buttonClass("secondary")} mt-3 gap-2`}
        >
          {leaving ? (
            <>
              <ClockIcon />
              ログアウト中…
            </>
          ) : (
            "ログアウト"
          )}
        </button>
      </section>
      <div className="mt-3">
        <OptionRow
          icon={MapIcon}
          title="保存したお店を見る"
          caption={
            area === null
              ? `${saveCount}件`
              : `${area} \u00a0·\u00a0 ${saveCount}件`
          }
          onSelect={() => navigate({ to: "/saves" })}
          look="action"
        />
      </div>
      <ConfirmDialog
        open={confirming}
        title="ログアウトしますか？"
        confirmLabel="ログアウト"
        onConfirm={logOut}
        onCancel={() => setConfirming(false)}
      >
        記録はアカウントに残ります。もう一度ログインすると、この端末でも確認できます。
      </ConfirmDialog>
    </>
  );
}

function Count({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse gap-1">
      <dt className="text-control text-muted">{label}</dt>
      <dd className="text-card">{value}</dd>
    </div>
  );
}
