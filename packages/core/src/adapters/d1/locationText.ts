import { toSearchText } from "@repo/core/lib/searchText";

/**
 * The form in which locations are searched: that of `toSearchText` without 大字,
 * which adds nothing to the name of a town, and which addresses often leave out.
 */
export const toLocationText = (text: string): string =>
  toSearchText(text).replaceAll("大字", "");

/** What the name of a prefecture or a municipality ends with, and how it is read. */
export const AREA_ENDS = {
  label: ["都", "道", "府", "県", "市", "区", "町", "村"],
  reading: [
    ...["と", "どう", "ふ", "けん", "し", "く"],
    ...["まち", "ちょう", "むら", "そん"],
  ],
};
