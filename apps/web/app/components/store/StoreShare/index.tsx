"use client";

import type { Category } from "@repo/core/domain/store/valueObject";
import { useRef, useState } from "react";
import { summaryOf } from "@/components/store/category";
import { StoreIcon } from "@/components/store/StoreIcon";
import { buttonClass } from "@/components/ui/Button";
import { circleButtonClass } from "@/components/ui/CircleButton";
import { ShareIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/Sheet";
import { Toast } from "@/components/ui/Toast";

export type SharedStore = Readonly<{
  name: string;
  category: Category;
  area: string | null;
  iconUrl: string | null;
  photoUrl: string | null;
  closed: boolean;
}>;

/** The browser rejects with this when the user leaves the share menu. */
const isAbort = (error: unknown) =>
  error instanceof DOMException && error.name === "AbortError";

export function StoreShare({
  store,
  url,
  trigger = "circle",
}: {
  store: SharedStore;
  /** The one to send, with the origin. */
  url: string;
  /** What opens the sheet: an icon on top of the page, or a whole button. */
  trigger?: "circle" | "button";
}) {
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const isSharing = useRef(false);
  const [notice, setNotice] = useState<string | null>(null);

  const openSheet = () => {
    setFailure(null);
    setNotice(null);
    setOpen(true);
  };

  const share = async () => {
    // The browser refuses a second menu while the first is open.
    if (isSharing.current) return;
    isSharing.current = true;
    setFailure(null);
    try {
      await navigator.share({ title: store.name, url });
      setOpen(false);
    } catch (error) {
      if (isAbort(error)) setOpen(false);
      else
        setFailure(
          "共有メニューを開けませんでした。リンクをコピーしてください。",
        );
    }
    isSharing.current = false;
  };

  const copy = async () => {
    setFailure(null);
    try {
      await navigator.clipboard.writeText(url);
      setOpen(false);
      setNotice("リンクをコピーしました");
    } catch {
      setFailure(
        "コピーできませんでした。このリンクを選んでコピーしてください。",
      );
    }
  };

  return (
    <>
      <button
        type="button"
        aria-label={trigger === "circle" ? "お店を共有" : undefined}
        aria-haspopup="dialog"
        onClick={openSheet}
        className={
          trigger === "circle" ? circleButtonClass : buttonClass("primary")
        }
      >
        {trigger === "circle" ? <ShareIcon /> : "共有する"}
      </button>
      <Sheet open={open} title="お店を共有" onClose={() => setOpen(false)}>
        <SharedStoreCard store={store} />
        {failure === null ? null : (
          <div role="alert" className="mt-4 text-meta">
            <p>{failure}</p>
            <p className="mt-1 select-all [overflow-wrap:anywhere]">{url}</p>
          </div>
        )}
        <div className="mt-4 space-y-4">
          {"share" in navigator ? (
            <button
              type="button"
              onClick={share}
              className={buttonClass("primary")}
            >
              共有メニューを開く
            </button>
          ) : null}
          <button
            type="button"
            onClick={copy}
            className={buttonClass("secondary")}
          >
            リンクをコピー
          </button>
        </div>
      </Sheet>
      <Toast message={notice} onAction={() => setNotice(null)} />
    </>
  );
}

function SharedStoreCard({ store }: { store: SharedStore }) {
  return (
    <div className="mt-5 flex items-center gap-3 rounded-20 bg-surface p-3">
      {store.photoUrl === null ? (
        <StoreIcon category={store.category} iconUrl={store.iconUrl} />
      ) : (
        <img
          src={store.photoUrl}
          alt=""
          className="size-20 shrink-0 rounded-12 bg-pale object-cover"
        />
      )}
      <div className="min-w-0">
        <p className="text-caption text-muted">
          {store.closed ? "閉店" : "掲載中"}
        </p>
        <p className="line-clamp-2 text-card [overflow-wrap:anywhere]">
          {store.name}
        </p>
        <p className="mt-0.5 truncate text-meta font-normal text-muted">
          {summaryOf(store.category, store.area)}
        </p>
      </div>
    </div>
  );
}
