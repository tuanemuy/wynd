"use client";

import { placeNameOf } from "@repo/core/area";
import type { ReactNode } from "react";
import { buttonClass } from "@/components/ui/Button";
import { ContactIcon } from "@/components/ui/icons";
import { ResultCard } from "@/components/ui/ResultCard";
import { SectionCount, SectionHeading } from "@/components/ui/SectionHeading";
import type { Listings as ListingsResult } from "../action";
import { countOf, foundAs, reportSummary, waitingFor } from "../display";
import { StoreRow } from "../StoreRow";

/** What waits for an admin, or the stores of a search. */
export function Listings({
  result,
  onReload,
  onMore,
  onCloseSearch,
  onAdd,
}: {
  result: ListingsResult;
  onReload: () => void;
  onMore: () => void;
  onCloseSearch: () => void;
  onAdd: () => void;
}) {
  if (result.kind === "Search") {
    const { stores } = result;
    return stores.length === 0 ? (
      <ResultCard
        title="No matching places"
        action={
          <button
            type="button"
            onClick={onCloseSearch}
            className={buttonClass("primary")}
          >
            検索を閉じる
          </button>
        }
      >
        店名やリンクを確認してください。
      </ResultCard>
    ) : (
      <div className="space-y-3">
        <Section title="Search results" count={countOf(stores.length)}>
          {stores.map((store) => (
            <li key={store.id}>
              <StoreRow
                store={store}
                caption={foundAs(
                  store,
                  store.address === null ? null : placeNameOf(store.address),
                )}
              />
            </li>
          ))}
        </Section>
        <button
          // React would turn it into the one of the list, with its focus.
          key="close"
          type="button"
          onClick={onCloseSearch}
          className={buttonClass("secondary")}
        >
          検索を閉じる
        </button>
      </div>
    );
  }

  const { stores, reports } = result;
  const isEmpty = stores.items.length === 0 && reports.items.length === 0;
  const add = (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onAdd}
      className={buttonClass(isEmpty ? "secondary" : "primary")}
    >
      URLからお店を追加
    </button>
  );
  if (isEmpty) {
    return (
      <div className="mt-[76px] space-y-3">
        <ResultCard
          title="All caught up"
          action={
            <button
              type="button"
              onClick={onReload}
              className={buttonClass("primary")}
            >
              更新する
            </button>
          }
        >
          確認待ちのお店や未処理の報告はありません。
        </ResultCard>
        {add}
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {stores.items.length === 0 ? null : (
        <Section
          title="Pending review"
          count={countOf(stores.items.length, stores.hasMore)}
        >
          {stores.items.map((store) => (
            <li key={store.id}>
              <StoreRow store={store} caption={waitingFor(store)} />
            </li>
          ))}
        </Section>
      )}
      {reports.items.length === 0 ? null : (
        <Section
          title="Open reports"
          count={countOf(reports.items.length, reports.hasMore)}
        >
          {reports.items.map(({ id, kind, createdAt, store }) => (
            <li key={id}>
              <StoreRow
                store={store}
                caption={reportSummary(kind, createdAt)}
                icon={
                  <ContactIcon size={24.53} className="translate-[3.53px]" />
                }
              />
            </li>
          ))}
        </Section>
      )}
      {stores.hasMore || reports.hasMore ? (
        <button
          type="button"
          onClick={onMore}
          className={buttonClass("secondary")}
        >
          もっと見る
        </button>
      ) : null}
      {add}
    </div>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: string;
  children: ReactNode;
}) {
  return (
    <section>
      <SectionHeading title={title}>
        <SectionCount>{count}</SectionCount>
      </SectionHeading>
      <ul className="mt-3 space-y-3">{children}</ul>
    </section>
  );
}
