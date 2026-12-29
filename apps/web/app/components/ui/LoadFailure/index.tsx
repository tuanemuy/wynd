"use client";

import { buttonClass } from "@/components/ui/Button";
import { ResultCard } from "@/components/ui/ResultCard";

/** What a screen shows when its content did not load. */
export function LoadFailure({
  title = "Couldn’t load places",
  text = "通信環境を確認してからお試しください。",
  onRetry,
}: {
  title?: string;
  text?: string;
  onRetry: () => void;
}) {
  return (
    <ResultCard
      role="alert"
      title={title}
      action={
        <button
          type="button"
          onClick={onRetry}
          className={buttonClass("primary")}
        >
          再読み込み
        </button>
      }
    >
      {text}
    </ResultCard>
  );
}
