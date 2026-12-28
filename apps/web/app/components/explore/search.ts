import type { Category } from "@repo/core/domain/store/valueObject";
import { isCategory } from "@/components/store/category";
import type { View } from "@/components/ui/ViewSwitch";
import { parseRange } from "./range";

/**
 * What the URL of the nearby screen keeps, so that going back to it shows the
 * same range, categories and view. Without a range, the screen looks for the
 * location of the device.
 */
export type ExploreSearch = Readonly<{
  /** Written by `formatRange`. */
  range?: string;
  /** What the range was searched for with. */
  place?: string;
  /** Joined with commas. Absent for every category. */
  categories?: string;
  /** Absent for the default one. */
  view?: View;
}>;

/** `undefined` takes a value away. */
export type ExploreSearchChange = Readonly<{
  [Key in keyof ExploreSearch]: ExploreSearch[Key] | undefined;
}>;

export const DEFAULT_VIEW: View = "map";

const MAX_PLACE_LENGTH = 100;

export function parseCategories(raw: unknown): readonly Category[] | null {
  if (typeof raw !== "string") return null;
  const categories = [...new Set(raw.split(","))].filter(isCategory).sort();
  return categories.length > 0 ? categories : null;
}

/** Reads back with `parseCategories`. `undefined` for every category. */
export const formatCategories = (
  categories: readonly Category[],
): string | undefined =>
  categories.length > 0 ? [...categories].sort().join(",") : undefined;

/** Drops what is not valid: a broken URL still opens the screen. */
export function validateExploreSearch(
  search: Record<string, unknown>,
): ExploreSearch {
  const { view } = search;
  const range =
    typeof search.range === "string" && parseRange(search.range)
      ? search.range
      : undefined;
  // The router reads a name such as "1" as a number.
  const place =
    typeof search.place === "string" || typeof search.place === "number"
      ? String(search.place).slice(0, MAX_PLACE_LENGTH)
      : "";
  const categories = formatCategories(parseCategories(search.categories) ?? []);
  return {
    ...(range ? { range } : {}),
    ...(range && place ? { place } : {}),
    ...(categories ? { categories } : {}),
    ...((view === "map" || view === "list") && view !== DEFAULT_VIEW
      ? { view }
      : {}),
  };
}
