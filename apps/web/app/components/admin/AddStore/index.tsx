"use client";

import { useNavigate } from "@tanstack/react-router";
import { startTransition, useRef, useState, useTransition } from "react";
import { useNoticeBoard } from "@/components/bookmark/NoticeBoard";
import { sendRecord } from "@/components/bookmark/sendRecord";
import { buttonClass } from "@/components/ui/Button";
import { ClockIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/Sheet";
import { TextField } from "@/components/ui/TextField";
import { useReconcile } from "@/presentation/reconcile";
import { addStoreFn } from "../action";

/** Longer than the lookups may take. */
const TIMEOUT_MS = 45_000;
const FAILED = "お店を追加できませんでした。もう一度お試しください。";

/** Whether it leads to a site, which then is one of no store. */
const isSite = (text: string) => /^https?:\/\/[^\s/]+\.[^\s/]/i.test(text);

/** Adds the store of a URL, or finds the one that has it, and opens it. */
export function AddStore({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [adding, startAdding] = useTransition();
  const sending = useRef(false);
  const field = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const reconcile = useReconcile();
  const showNotice = useNoticeBoard();
  const typed = url.trim();

  const add = async () => {
    const result = await sendRecord(() =>
      addStoreFn({
        data: { url: typed },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }),
    ).catch((cause: unknown) => {
      console.error(cause);
      return null;
    });
    switch (result?.kind) {
      case "Created":
      case "Existing":
        await navigate({
          to: "/admin/stores/$storeId",
          params: { storeId: result.storeId },
        });
        if (result.kind === "Existing") {
          showNotice(
            { message: "登録済みのお店を開きます", action: "close" },
            "bottom",
          );
        }
        return;
      case "Forbidden":
        return reconcile();
      default:
        startTransition(() =>
          setError(
            result?.kind !== "InvalidUrl"
              ? FAILED
              : isSite(typed)
                ? "地図や口コミサイトのURLは使えません。"
                : "お店の公式SNSかサイトのURLを入力してください。",
          ),
        );
        field.current?.focus();
    }
  };
  const submit = () => {
    // Two events can come before the button shows that it is busy.
    if (sending.current || typed === "") return;
    sending.current = true;
    startAdding(async () => {
      await add();
      sending.current = false;
    });
  };

  return (
    <Sheet
      open={open}
      title="URLからお店を追加"
      locked={adding}
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="mt-4"
      >
        <TextField
          ref={field}
          className="-mr-2.5"
          label="お店のSNS・サイトのURL"
          placeholder="https://"
          inputMode="url"
          value={url}
          onChange={(value) => {
            setUrl(value);
            setError(null);
          }}
          readOnly={adding}
          error={error}
        />
        <button
          type="submit"
          disabled={typed === ""}
          aria-busy={adding}
          className={`${buttonClass("primary")} mt-[19.7px] gap-2 disabled:pointer-events-none disabled:bg-line disabled:text-muted`}
        >
          {adding ? (
            <>
              <ClockIcon />
              お店を確認中…
            </>
          ) : (
            "お店を追加"
          )}
        </button>
      </form>
    </Sheet>
  );
}
