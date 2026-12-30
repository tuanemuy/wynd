"use client";

import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { NoticeToast } from "@/components/bookmark/NoticeToast";
import type { Notice } from "@/components/bookmark/notice";
import { circleButtonClass } from "@/components/ui/CircleButton";
import {
  ContactIcon,
  DotsIcon,
  MapIcon,
  ShopIcon,
} from "@/components/ui/icons";
import { OptionRow } from "@/components/ui/OptionRow";
import { Sheet } from "@/components/ui/Sheet";
import { StoreReport } from "../StoreReport";

/** What else can be done from the page of a store. */
export function StoreMenu({
  storeId,
  name,
}: {
  storeId: string;
  name: string;
}) {
  const [sheet, setSheet] = useState<"menu" | "report" | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const navigate = useNavigate();
  return (
    <>
      <button
        type="button"
        aria-label="その他の操作"
        aria-haspopup="dialog"
        onClick={() => {
          setNotice(null);
          setSheet("menu");
        }}
        className={circleButtonClass}
      >
        <DotsIcon />
      </button>
      <Sheet
        open={sheet === "menu"}
        title="その他の操作"
        onClose={() => setSheet(null)}
      >
        <div className="mt-4 space-y-4">
          <OptionRow
            icon={ContactIcon}
            title="誤りを報告する"
            onSelect={() => setSheet("report")}
            look="short"
          />
          <OptionRow
            icon={ShopIcon}
            title="店舗ページを編集"
            caption="オーナーの方はInstagramで本人確認"
            onSelect={() =>
              navigate({ to: "/owner", search: { store: storeId } })
            }
            look="action"
            tile="small"
          />
          <OptionRow
            icon={MapIcon}
            title="周辺のお店を探す"
            onSelect={() => navigate({ to: "/" })}
            look="short"
          />
        </div>
      </Sheet>
      <Sheet
        open={sheet === "report"}
        title="誤りを報告"
        onClose={() => setSheet(null)}
      >
        <StoreReport
          storeId={storeId}
          name={name}
          onDone={(outcome) => {
            setSheet(null);
            setNotice(outcome);
          }}
        />
      </Sheet>
      <NoticeToast notice={notice} onDone={() => setNotice(null)} />
    </>
  );
}
