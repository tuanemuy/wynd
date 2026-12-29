import type { ServiceArgs } from "../types";

const PORTION = 1000;
/** Of each kind. The next run deletes the rest. */
export const MAX_PORTIONS = 50;

async function deleteAll(
  deletePortion: (limit: number) => Promise<number>,
): Promise<number> {
  let deleted = 0;
  for (let portion = 0; portion < MAX_PORTIONS; portion += 1) {
    const count = await deletePortion(PORTION);
    if (count === 0) break;
    deleted += count;
  }
  return deleted;
}

/** Deletes the owner sessions and the login links that are of no use. */
export async function cleanUpAccountTokens({
  container: {
    repositories: { ownerSessions, loginLinks },
    clock,
  },
}: Pick<ServiceArgs<never>, "container">): Promise<
  Readonly<{ sessions: number; links: number }>
> {
  const now = clock.now();
  return {
    sessions: await deleteAll((limit) =>
      ownerSessions.deleteExpired(now, limit),
    ),
    links: await deleteAll((limit) => loginLinks.deleteStale(now, limit)),
  };
}
