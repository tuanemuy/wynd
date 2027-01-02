import { toSearchText } from "@repo/core/lib/searchText";

/**
 * The form in which locations are searched: that of `toSearchText` without 大字,
 * which adds nothing to the name of a town, and which addresses often leave out.
 */
export const toLocationText = (text: string): string =>
  toSearchText(text).replaceAll("大字", "");
