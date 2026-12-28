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
  /** Joined with commas. Absent for every category. */
  categories?: string;
  /** Absent for the default one. */
  view?: View;
}>;

export const DEFAULT_VIEW: View = "list";

export function parseCategories(raw: unknown): readonly Category[] | null {
  if (typeof raw !== "string") return null;
  const categories = [...new Set(raw.split(","))].filter(isCategory).sort();
  return categories.length > 0 ? categories : null;
}

/** Drops what is not valid: a broken URL still opens the screen. */
export function validateExploreSearch(
  search: Record<string, unknown>,
): ExploreSearch {
  const { range, view } = search;
  const categories = parseCategories(search.categories);
  return {
    ...(typeof range === "string" && parseRange(range) ? { range } : {}),
    ...(categories ? { categories: categories.join(",") } : {}),
    ...((view === "map" || view === "list") && view !== DEFAULT_VIEW
      ? { view }
      : {}),
  };
}
