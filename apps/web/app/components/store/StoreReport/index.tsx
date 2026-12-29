"use client";

import { REPORT_KINDS, type ReportKind } from "@repo/core/domain/report/entity";
import { startTransition, useActionState, useId, useState } from "react";
import { NoticeToast } from "@/components/bookmark/NoticeToast";
import type { Notice } from "@/components/bookmark/notice";
import { buttonClass } from "@/components/ui/Button";
import { circleButtonClass } from "@/components/ui/CircleButton";
import { CheckIcon, DotsIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/Sheet";
import { submitReportFn } from "../action";

const KIND_LABELS: Readonly<Record<ReportKind, string>> = {
  closed: "閉店している",
  wrongInfo: "名前・住所・カテゴリー・リンクが違う",
  notAStore: "お店ではない",
  other: "その他（重複登録など）",
};

const SENT: Notice = { message: "ご報告ありがとうございます", action: "close" };
const NOT_REPORTABLE: Notice = {
  message: "報告を送れませんでした",
  action: "reload",
};

/** Lets anyone tell what is wrong with a store. */
export function StoreReport({
  storeId,
  name,
}: {
  storeId: string;
  name: string;
}) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  return (
    <>
      <button
        type="button"
        aria-label="誤りを報告"
        aria-haspopup="dialog"
        onClick={() => {
          setNotice(null);
          setOpen(true);
        }}
        className={circleButtonClass}
      >
        <DotsIcon />
      </button>
      <Sheet open={open} title="誤りを報告" onClose={() => setOpen(false)}>
        <ReportForm
          storeId={storeId}
          name={name}
          onDone={(outcome) => {
            setOpen(false);
            setNotice(outcome);
          }}
        />
      </Sheet>
      <NoticeToast notice={notice} onDone={() => setNotice(null)} />
    </>
  );
}

function ReportForm({
  storeId,
  name,
  onDone,
}: {
  storeId: string;
  name: string;
  onDone: (notice: Notice) => void;
}) {
  const [kind, setKind] = useState<ReportKind | null>(null);
  const errorId = useId();

  const send = async (
    _: string | null,
    chosen: ReportKind | null,
  ): Promise<string | null> => {
    if (chosen === null) return "報告の種類を選んでください。";
    const result = await submitReportFn({
      data: { storeId, kind: chosen },
    }).catch((error: unknown) => {
      console.error(error);
      return null;
    });
    switch (result?.kind) {
      case "Accepted":
        startTransition(() => onDone(SENT));
        return null;
      case "NotReportable":
      case "NotFound":
        startTransition(() => onDone(NOT_REPORTABLE));
        return null;
      case "TooManyReports":
        return "続けて報告できません。少し待ってお試しください。";
      default:
        return "報告を送れませんでした。もう一度お試しください。";
    }
  };
  const [message, dispatch, isPending] = useActionState(send, null);
  const submit = (chosen: ReportKind | null) => {
    if (!isPending) startTransition(() => dispatch(chosen));
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit(kind);
      }}
      className="mt-4"
    >
      <fieldset aria-describedby={message === null ? undefined : errorId}>
        <legend className="text-meta font-normal text-muted [overflow-wrap:anywhere]">
          {name} · 該当するものを1つ選んでください。
        </legend>
        <div className="mt-4 rounded-20 bg-surface px-3 py-3">
          {REPORT_KINDS.map((option) => (
            <label
              key={option}
              className="flex min-h-[50px] cursor-pointer items-center gap-3 border-b border-line rounded-[2px] py-2 last:border-transparent hover:bg-pale has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-dock"
            >
              <span className="relative flex size-[23.3px] shrink-0 items-center justify-center">
                <input
                  type="radio"
                  name="kind"
                  checked={kind === option}
                  onChange={() => setKind(option)}
                  className="peer absolute inset-0 cursor-pointer appearance-none rounded-999 border border-line outline-none checked:border-done checked:bg-done"
                />
                <CheckIcon
                  size={17.17}
                  className="pointer-events-none relative hidden peer-checked:block"
                />
              </span>
              {KIND_LABELS[option]}
            </label>
          ))}
        </div>
      </fieldset>
      <p
        id={errorId}
        role="alert"
        className="mt-4 text-control text-urgent empty:hidden"
      >
        {message}
      </p>
      <button
        type="submit"
        aria-busy={isPending}
        className={`${buttonClass("primary")} mt-4`}
      >
        {isPending ? "送信中…" : "報告を送る"}
      </button>
    </form>
  );
}
