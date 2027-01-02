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

const positionsOf = (text: string) =>
  Array.from({ length: text.length }, (_, at) => at);

/** Where the names in a row go on, when the first one starts at `start`. */
const insideOf = (names: readonly string[], start: number): number[] =>
  names.flatMap((name, i) => {
    const from = start + names.slice(0, i).join("").length;
    return Array.from({ length: name.length - 1 }, (_, at) => from + at + 1);
  });

/**
 * The places within the name of the prefecture, the district and the
 * municipality that an address without spaces starts with. An address can be
 * there twice. Elsewhere the same letters are another name, as in 静岡県庁,
 * 前橋市役所 or 南長野県町.
 */
function insideOfAreas(address: string): ReadonlySet<number> {
  const [before = ""] = BEFORE_MUNICIPALITY.exec(address) ?? [];
  const prefectures = [...before.matchAll(PREFECTURE)];
  const municipality = municipalityParts(address.slice(before.length)).flatMap(
    (part) => part.split(AFTER_ISLAND),
  );
  const names = [...(prefectures.at(-1) ?? []), ...municipality];
  const isWhole = prefectures.length > 0 && municipality.length > 0;
  const starts = positionsOf(address).filter(
    (at) => isWhole && address.startsWith(names.join(""), at),
  );
  return new Set([
    ...prefectures.flatMap(({ 0: name, index }) => insideOf([name], index)),
    ...insideOf(municipality, before.length),
    ...starts.flatMap((start) => insideOf(names, start)),
  ]);
}

/**
 * Whether an address holds a term. It does not start within the name of a
 * prefecture, a district or a municipality: 京都 is not in 東京都.
 */
export function isInAddress(term: string, address: string): boolean {
  const text = withoutSpaces(toNameText(address));
  const searched = withoutSpaces(term);
  const inside = insideOfAreas(text);
  return positionsOf(text).some(
    (at) => text.startsWith(searched, at) && !inside.has(at),
  );
}
