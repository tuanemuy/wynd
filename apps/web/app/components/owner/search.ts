const FAILURES = ["canceled", "personal", "unavailable", "conflict"] as const;
/** Why the way back from the social service ended without a store. */
export type SignInFailure = (typeof FAILURES)[number];

const TASKS = ["register", "edit", "photo"] as const;
/** A step in the work on the store that has a screen of its own. */
export type OwnerTask = (typeof TASKS)[number];

export type OwnerSearch = Readonly<{
  failed?: SignInFailure;
  task?: OwnerTask;
  /** The store whose page led here. */
  store?: string;
}>;

/** Drops what is not valid: a broken URL still opens the screen. */
export function validateOwnerSearch(
  search: Record<string, unknown>,
): OwnerSearch {
  const failed = FAILURES.find((known) => known === search.failed);
  const task = TASKS.find((known) => known === search.task);
  const { store } = search;
  return {
    ...(failed ? { failed } : {}),
    ...(task ? { task } : {}),
    // The router reads an id of digits as a number.
    ...(store === undefined || store === "" ? {} : { store: String(store) }),
  };
}
