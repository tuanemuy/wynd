import type { StoreSummary } from "@repo/core/application/store/adminStoreView";
import type { SurveyView } from "@repo/core/application/survey/listSurveys";
import { areaOf, municipalityOf } from "@repo/core/area";
import type { ReportKind } from "@repo/core/domain/report/entity";
import { accountOf } from "@/components/saves/display";
import { CATEGORY_DISPLAY } from "@/components/store/category";
import { displayDay, displayTime } from "@/components/visits/dates";

const STATE_DISPLAY: Readonly<
  Record<
    StoreSummary["state"],
    Readonly<{ label: string; tone: "done" | "new" | "muted" }>
  >
> = {
  awaitingConfirmation: { label: "確認待ち", tone: "new" },
  awaitingAddress: { label: "住所待ち", tone: "new" },
  rejected: { label: "登録しない", tone: "muted" },
  listed: { label: "掲載中", tone: "done" },
  closed: { label: "閉店", tone: "muted" },
  withdrawn: { label: "掲載をやめた", tone: "muted" },
};

export const REPORT_LABELS: Readonly<Record<ReportKind, string>> = {
  closed: "閉店している",
  wrongInfo: "情報が違う",
  notAStore: "お店ではない",
  other: "その他",
};

const REVIEW_LABEL = "レビュー待ち";
const joined = (...parts: readonly (string | null | false)[]) =>
  parts.filter(Boolean).join(" · ");

/** "喫茶 水音", or the account or the site while no name is known. */
export const nameOf = ({ name, url }: StoreSummary): string =>
  name ?? accountOf(url);

/** "掲載中 · 公式確認済み", and the color that goes with it. */
export function stateOf({ state, awaitingReview, verified }: StoreSummary) {
  const { label, tone } = STATE_DISPLAY[state];
  return {
    label: joined(
      label,
      awaitingReview && REVIEW_LABEL,
      verified && "公式確認済み",
    ),
    tone,
  };
}

/** "カフェ・スイーツ · 木屋町三条" */
export const summaryOfListing = ({ category, address }: StoreSummary) =>
  joined(
    CATEGORY_DISPLAY[category].label,
    address === null ? "住所未設定" : (areaOf(address) ?? address),
  );

/** What the store waits for, and where it is or who runs it. */
export const waitingFor = (store: StoreSummary): string =>
  joined(
    store.awaitingReview ? REVIEW_LABEL : STATE_DISPLAY[store.state].label,
    store.address === null
      ? store.name !== null && accountOf(store.url)
      : (areaOf(store.address) ?? store.address),
  );

/** "掲載中 · 京都市中京区 木屋町三条", for a list of any stores. */
export const foundAs = (store: StoreSummary, place: string | null): string =>
  joined(STATE_DISPLAY[store.state].label, place);

/** "12月12日 10:05" */
export const reportedAt = (date: Date): string =>
  `${displayDay(date)} ${displayTime(date)}`;

export const reportSummary = (kind: ReportKind, date: Date): string =>
  joined(REPORT_LABELS[kind], reportedAt(date));

export const countOf = (count: number, hasMore = false): string =>
  `${count}件${hasMore ? "以上" : ""}`;

/** "35.009, 135.766", to about 100 m. */
const displayPoint = ({
  lat,
  lng,
}: Readonly<{ lat: number; lng: number }>): string =>
  `${lat.toFixed(3)}, ${lng.toFixed(3)}`;

/** "京都市中京区", or the point while no address tells it. */
export const municipalityAt = (
  center: Readonly<{ lat: number; lng: number }>,
  address: string | null,
): string => (address && municipalityOf(address)) || displayPoint(center);

/** "木屋町三条", or as much as the address near the center tells. */
export const townOf = ({
  area,
  address,
}: Pick<SurveyView, "area" | "address">): string =>
  (address && areaOf(address)) || municipalityAt(area.center, address);

/** "500 m" or "1 km" */
export const displayRadius = (meters: number): string =>
  meters < 1000 ? `${meters} m` : `${meters / 1000} km`;
