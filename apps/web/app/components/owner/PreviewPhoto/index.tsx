"use client";

import { useRef, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import type { PreviewedStore } from "../action";
import { SharePreview } from "../SharePreview";
import { shrinkPhoto } from "../shrinkPhoto";

/** Chooses the photo of the preview, or takes it away. */
export function PreviewPhoto({
  store,
  busy,
  onChoose,
  onUnreadable,
  onRemove,
}: {
  store: PreviewedStore;
  busy: boolean;
  onChoose: (photo: Blob) => void;
  /** The file is not an image that the browser knows. */
  onUnreadable: () => void;
  onRemove: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(false);
  const waits = busy || preparing;

  const prepare = async (file: File) => {
    setPreparing(true);
    const photo = await shrinkPhoto(file);
    setPreparing(false);
    if (photo) onChoose(photo);
    else onUnreadable();
  };

  return (
    <div className="space-y-3">
      <SharePreview store={store} />
      <p className="rounded-20 bg-surface p-5 text-body text-muted">
        変更後に共有したリンクから、新しい画像が使われます。すでに送った画像は変わりません。
      </p>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="写真のファイル"
        hidden
        onChange={({ currentTarget }) => {
          const [file] = currentTarget.files ?? [];
          // The same file can be chosen again.
          currentTarget.value = "";
          if (file) prepare(file);
        }}
      />
      <button
        type="button"
        aria-busy={waits}
        onClick={() => {
          if (!waits) input.current?.click();
        }}
        className={`${buttonClass("primary")} aria-busy:opacity-70`}
      >
        {preparing
          ? "写真を準備中…"
          : store.photoUrl === null
            ? "写真を選ぶ"
            : "写真を差し替える"}
      </button>
      {store.photoUrl === null ? null : (
        <button
          type="button"
          aria-busy={waits}
          onClick={() => {
            if (!waits) onRemove();
          }}
          className={`${buttonClass("secondary")} aria-busy:opacity-70`}
        >
          写真を外す
        </button>
      )}
    </div>
  );
}
