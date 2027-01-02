import { municipalityParts } from "@repo/core/area";
import { toNameText } from "@repo/core/lib/searchText";
import { PREFECTURES } from "./placeText";

const PREFECTURE = new RegExp(PREFECTURES, "g");
/** What stands before the municipality: a postal code, 日本 and the prefecture. */
const BEFORE_MUNICIPALITY = new RegExp(
  `^(?:日本|\\P{L}|ー|${PREFECTURES})*`,
  "u",
);
/** 八丈島八丈町 and 三宅島三宅村 have the island before the municipality. */
const AFTER_ISLAND = /(?<=^(?:八丈|三宅)島)/;

/** Spaces and characters that show nothing. */
const withoutSpaces = (text: string) => text.replace(/[\s\p{Cf}]/gu, "");

/** The prefectures, the district and the municipality in an address without spaces. */
export function areaNamesOf(address: string): readonly string[] {
  const local = address.replace(BEFORE_MUNICIPALITY, "");
  return [
    ...(address.match(PREFECTURE) ?? []),
    ...municipalityParts(local).flatMap((part) => part.split(AFTER_ISLAND)),
  ];
}

function isWithin(name: string, text: string, at: number): boolean {
  const start = at === 0 ? -1 : text.lastIndexOf(name, at - 1);
  return start >= 0 && at < start + name.length;
}

/**
 * Whether an address holds a term. It does not start within the name of a
 * prefecture, a district or a municipality: 京都 is not in 東京都.
 */
export function isInAddress(term: string, address: string): boolean {
  const text = withoutSpaces(toNameText(address));
  const searched = withoutSpaces(term);
  const names = areaNamesOf(text);
  return Array.from({ length: text.length }, (_, at) => at).some(
    (at) =>
      text.startsWith(searched, at) &&
      !names.some((name) => isWithin(name, text, at)),
  );
}
