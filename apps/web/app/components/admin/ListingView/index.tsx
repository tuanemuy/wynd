"use client";

import type { ReportView } from "@repo/core/application/report/reportView";
import type { AdminStoreView } from "@repo/core/application/store/adminStoreView";
import type { StoreLink } from "@repo/core/domain/store/valueObject";
import type { ReactNode } from "react";
import { LINK_DISPLAY } from "@/components/store/StoreDetail/StoreLinks";
import { buttonClass } from "@/components/ui/Button";
import { LocationIcon } from "@/components/ui/icons";
import {
  OptionRowContent,
  optionRowClass,
  RowTile,
} from "@/components/ui/OptionRow";
import { SectionCount, SectionHeading } from "@/components/ui/SectionHeading";
import { countOf, REPORT_LABELS, reportedAt } from "../display";
import { ListingCard } from "../ListingCard";

/** A store with what is known of it, its links and its open reports. */
export function ListingView({
  store,
  reports,
  onEdit,
  onManageLinks,
  onCloseReport,
  children,
}: {
  store: AdminStoreView;
  reports: readonly ReportView[];
  onEdit: () => void;
  onManageLinks: () => void;
  onCloseReport: (report: ReportView, how: "resolve" | "dismiss") => void;
  /** What can be done next. */
  children: ReactNode;
}) {
  return (
    <div className="space-y-3">
      <ListingCard store={store} />
      <button
        type="button"
        onClick={onEdit}
        className={optionRowClass("action")}
      >
        <OptionRowContent
          leading={
            <RowTile>
              <LocationIcon />
            </RowTile>
          }
          title={store.address ?? "住所を入力してください"}
          caption="店名・住所・カテゴリーを編集"
        />
      </button>
      <section className="space-y-3">
        <SectionHeading title="Links">
          <button
            type="button"
            aria-label="リンクを管理"
            aria-haspopup="dialog"
            onClick={onManageLinks}
            className="-my-2 -mr-3 min-h-11 rounded-12 px-3 text-control text-muted hover:bg-pale active:opacity-70"
          >
            管理
          </button>
        </SectionHeading>
        <LinkList links={store.links} />
      </section>
      {reports.length === 0 ? null : (
        <section className="space-y-3">
          <SectionHeading title="Open reports">
            <SectionCount>{countOf(reports.length)}</SectionCount>
          </SectionHeading>
          <ul className="space-y-3">
            {reports.map((report) => (
              <li key={report.id} className="rounded-20 bg-surface p-4">
                <h3 className="text-body-strong">
                  {REPORT_LABELS[report.kind]}
                </h3>
                <p className="mt-2 text-control text-muted">
                  {reportedAt(report.createdAt)}
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onCloseReport(report, "dismiss")}
                    className={buttonClass("secondary")}
                  >
                    対応しない
                  </button>
                  <button
                    type="button"
                    onClick={() => onCloseReport(report, "resolve")}
                    className={buttonClass("primary")}
                  >
                    処理済みにする
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {children}
    </div>
  );
}

/** "@mizune", or the site as people write it. */
const detailOf = ({ handle, url }: StoreLink) =>
  handle === null
    ? url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")
    : `@${handle}`;

export const linkNameOf = (link: StoreLink, links: readonly StoreLink[]) => {
  const { label } = LINK_DISPLAY[link.kind];
  const isOnly = links.filter(({ kind }) => kind === link.kind).length === 1;
  return isOnly ? label : `${label} ${detailOf(link)}`;
};

/** The links of a store, which open in another tab. */
export function LinkList({ links }: { links: readonly StoreLink[] }) {
  return (
    <ul className="space-y-3">
      {links.map((link) => {
        const { label, icon: LinkIcon } = LINK_DISPLAY[link.kind];
        return (
          <li key={link.key}>
            <a
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className={optionRowClass("action")}
            >
              <OptionRowContent
                leading={
                  <RowTile plain={link.kind !== "website"}>
                    <LinkIcon />
                  </RowTile>
                }
                title={label}
                caption={detailOf(link)}
                dense
              />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
