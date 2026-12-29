import { MAX_PAGES, MAX_QUERY_LENGTH } from "./schema";

const TASKS = ["edit", "register", "review", "merge"] as const;
/** A step in the work on a store that has a screen of its own. */
export type Task = (typeof TASKS)[number];

const parseQuery = (raw: unknown): string | null => {
  // The router reads a name such as "1" as a number.
  const query =
    typeof raw === "string" || typeof raw === "number"
      ? String(raw).trim().slice(0, MAX_QUERY_LENGTH)
      : "";
  return query === "" ? null : query;
};

export type ListingsSearch = Readonly<{
  q?: string;
  /** How far the lists are shown. Absent for the first page. */
  pages?: number;
}>;

/** Drops what is not valid: a broken URL still opens the screen. */
export function validateListingsSearch(
  search: Record<string, unknown>,
): ListingsSearch {
  const q = parseQuery(search.q);
  const pages = Number(search.pages);
  return {
    ...(q === null ? {} : { q }),
    ...(Number.isInteger(pages) && pages > 1
      ? { pages: Math.min(pages, MAX_PAGES) }
      : {}),
  };
}

export type ListingSearch = Readonly<{
  task?: Task;
  /** What the store to merge into is searched for with. */
  q?: string;
}>;

export function validateListingSearch(
  search: Record<string, unknown>,
): ListingSearch {
  const task = TASKS.find((known) => known === search.task);
  const q = task === "merge" ? parseQuery(search.q) : null;
  return { ...(task ? { task } : {}), ...(q === null ? {} : { q }) };
}
