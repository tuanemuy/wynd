import { formatCategories, parseCategories } from "@/components/explore/search";
import type { View } from "@/components/ui/ViewSwitch";

/** What the URL of the saves keeps, so that going back shows the same. */
export type SavesSearch = Readonly<{
  /** Joined with commas. Absent for every category. */
  categories?: string;
  /** Absent for the list. */
  view?: Extract<View, "map">;
}>;

/** Drops what is not valid: a broken URL still opens the screen. */
export function validateSavesSearch(
  search: Record<string, unknown>,
): SavesSearch {
  const categories = formatCategories(parseCategories(search.categories) ?? []);
  return {
    ...(categories ? { categories } : {}),
    ...(search.view === "map" ? { view: search.view } : {}),
  };
}
