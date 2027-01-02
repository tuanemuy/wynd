import { municipalityParts } from "@repo/core/area";
import { toNameText } from "@repo/core/lib/searchText";
import { PREFECTURES } from "./placeText";

/** A postal code or the country, for example. */
const BEFORE_NAMES = /^(?:日本|\P{L}|ー)*/u;
const PREFECTURE = new RegExp(`^(?:${PREFECTURES})`);
/** 八丈島八丈町 and 三宅島三宅村 have the island before the municipality. */
const AFTER_ISLAND = /(?<=^(?:八丈|三宅)島)/;

/** What starts an address that is written twice: 東京都東京都 or 東京都府中市〒東京都府中市. */
const REPEATED = new RegExp(`(${PREFECTURES})(.*?)\\P{L}*(?=\\1\\2)`, "u");

/** Spaces and characters that show nothing. */
const withoutSpaces = (text: string) => text.replace(/[\s\p{Cf}]/gu, "");

/**
 * What stands before the names, the prefecture, the district and the
 * municipality in their parts, and what is left of an address without spaces.
 * The first two are empty where it has none.
 */
export function addressParts(address: string): readonly string[] {
  const [start = ""] = BEFORE_NAMES.exec(address) ?? [];
  const [prefecture = ""] = PREFECTURE.exec(address.slice(start.length)) ?? [];
  const municipality = municipalityParts(
    address.slice(start.length + prefecture.length),
  ).flatMap((part) => part.split(AFTER_ISLAND));
  const parts = [start, prefecture, ...municipality];
  return [...parts, address.slice(parts.join("").length)];
}

/**
 * Whether an address holds a term. It does not start within the name of a
 * prefecture, a district or a municipality: 京都 is not in 東京都.
 */
export function isInAddress(term: string, address: string): boolean {
  const text = withoutSpaces(toNameText(address)).replace(REPEATED, "");
  const searched = withoutSpaces(term);
  const parts = addressParts(text);
  const starts = parts.map((_, i) => parts.slice(0, i).join("").length);
  const [, first = 0] = starts;
  const rest = starts.at(-1) ?? 0;
  return Array.from({ length: text.length }, (_, at) => at).some(
    (at) =>
      (at < first || at >= rest || starts.includes(at)) &&
      text.startsWith(searched, at),
  );
}
