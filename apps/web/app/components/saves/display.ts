import type { MySave } from "@repo/core/application/bookmark/listMySaves";
import { areaOf } from "@repo/core/area";
import { StoreLink } from "@repo/core/domain/store/valueObject";
import { CATEGORY_DISPLAY, summaryOf } from "@/components/store/category";
import type { WithPublicIcon } from "@/presentation/publicIcon";

export type SavedStore = WithPublicIcon<MySave["store"]>;
export type ShownSave = MySave & Readonly<{ store: SavedStore }>;

/** The saves of the chosen categories, and what the others tell. */
export type ShownSaves = Readonly<{
  /** `number` is the place among all saves, which a filter does not change. */
  saves: readonly NumberedSave[];
  /** Where the stores of all saves are, as far as it is known. */
  locations: readonly Readonly<{ lat: number; lng: number }>[];
}>;
export type NumberedSave = ShownSave & Readonly<{ number: number }>;

/** The status, where it is not the usual one. */
export const STATUS_LABELS: Readonly<
  Record<Exclude<SavedStore["status"], "listed">, string>
> = {
  closed: "閉店",
  awaiting: "登録待ち",
  withdrawn: "掲載をやめた",
  rejected: "登録しない",
};

/** Whether the store has a page. */
export const isPublic = ({ status }: SavedStore): boolean =>
  status === "listed" || status === "closed";

/** "instagram.com/mizune", as people write it. */
const withoutProtocol = (url: string) =>
  url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** "@mizune" for an account, and the rest of the URL for a site. */
export function accountOf(link: string): string {
  const parsed = StoreLink.parse(link);
  return parsed.ok && parsed.value.handle !== null
    ? `@${parsed.value.handle}`
    : withoutProtocol(link);
}

/** The name, or the site of the link while no name is known. */
export const titleOf = ({
  name,
  link,
}: Readonly<{ name: string | null; link: string }>): string =>
  name ?? withoutProtocol(link).split("/")[0] ?? link;

/** The link in full where it is all that is known. */
export const linkText = ({ name, link }: SavedStore): string =>
  name === null ? link : withoutProtocol(link);

export function savedSummaryOf({
  category,
  address,
  status,
}: SavedStore): string {
  const area = address === null ? null : areaOf(address);
  return status === "closed"
    ? `${STATUS_LABELS.closed} · ${summaryOf(category, area)}`
    : summaryOf(category, area);
}

/** "カフェ・スイーツ · 登録待ち", for a store that is not public. */
export const privateSummaryOf = ({ category, status }: SavedStore): string =>
  [
    CATEGORY_DISPLAY[category].label,
    ...(status === "listed" ? [] : [STATUS_LABELS[status]]),
  ].join(" · ");
