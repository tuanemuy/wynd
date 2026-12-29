import type { ServiceArgs } from "../types";

/** Longer than an image waits for the store that is saved with it. */
const KEPT_MS = 24 * 60 * 60 * 1000;
const PAGE_SIZE = 500;
/** The next run deletes the rest. */
export const MAX_DELETED = 500;

/** Deletes the images that no store shows, and returns how many. */
export async function cleanUpImages({
  container: { repositories, images, clock },
}: Pick<ServiceArgs<never>, "container">): Promise<number> {
  const createdBefore = new Date(clock.now().getTime() - KEPT_MS);
  let deleted = 0;
  let cursor: string | null = null;
  do {
    const page = await images.listKeys(createdBefore, cursor, PAGE_SIZE);
    // Asked at once, which the repository joins into one query.
    const used = await Promise.all(
      page.keys.map((key) => repositories.stores.isImageReferenced(key)),
    );
    for (const [index, key] of page.keys.entries()) {
      if (used[index]) continue;
      if (deleted === MAX_DELETED) return deleted;
      await images.delete(key);
      deleted += 1;
    }
    cursor = page.nextCursor;
  } while (cursor !== null);
  return deleted;
}
