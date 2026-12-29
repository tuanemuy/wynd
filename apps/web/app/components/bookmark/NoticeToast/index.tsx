"use client";

import { useNavigate } from "@tanstack/react-router";
import { type ComponentProps, useEffect, useEffectEvent } from "react";
import { Toast } from "@/components/ui/Toast";
import { useReconcile } from "@/presentation/reconcile";
import type { Notice } from "../notice";

const LABELS: Readonly<Record<Notice["action"], string>> = {
  close: "閉じる",
  reload: "再読み込み",
  visits: "履歴を見る",
  saves: "保存を見る",
  retry: "再試行",
  choose: "選び直す",
  reopen: "開き直す",
};

/** A notice that only leads elsewhere has no other way to go away. */
const SHOWN_MS = 8000;
const goesAway = ({ action }: Notice) =>
  action === "visits" || action === "saves";

export function NoticeToast({
  notice,
  onDone,
  place,
}: {
  notice: Notice | null;
  /** Takes the notice away. */
  onDone: () => void;
} & Pick<ComponentProps<typeof Toast>, "place">) {
  const reload = useReconcile();
  const navigate = useNavigate();
  const done = useEffectEvent(onDone);

  useEffect(() => {
    if (!notice || !goesAway(notice)) return;
    const timer = setTimeout(() => done(), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const act = () => {
    onDone();
    switch (notice?.action) {
      case "reload":
        return reload();
      case "visits":
        return navigate({ to: "/visits" });
      case "saves":
        return navigate({ to: "/saves" });
      case "retry":
      case "choose":
      case "reopen":
        return notice.retry?.();
    }
  };

  return (
    <Toast
      message={notice?.message ?? null}
      actionLabel={LABELS[notice?.action ?? "close"]}
      onAction={act}
      place={place}
    />
  );
}
