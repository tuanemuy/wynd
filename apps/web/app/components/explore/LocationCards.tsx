"use client";

import { buttonClass } from "@/components/ui/Button";
import { LocationIcon } from "@/components/ui/icons";
import { ResultCard } from "@/components/ui/ResultCard";

export function FindingLocation() {
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-20 bg-surface p-5 shadow-raised"
    >
      <span className="flex size-[42px] shrink-0 items-center justify-center rounded-12 bg-canvas">
        <LocationIcon />
      </span>
      <div>
        <p
          lang="en"
          className="font-latin text-section font-medium tracking-latin"
        >
          Finding your location…
        </p>
        <p className="text-meta font-normal text-muted">
          この近くのお店を探しています。
        </p>
      </div>
    </div>
  );
}

export function ChooseLocation({ onSearch }: { onSearch: () => void }) {
  return (
    <ResultCard
      role="alert"
      title="Choose a location"
      action={
        <button
          type="button"
          onClick={onSearch}
          className={buttonClass("primary")}
        >
          場所を検索
        </button>
      }
    >
      現在地が使えません。地名や駅名で探せます。
    </ResultCard>
  );
}
