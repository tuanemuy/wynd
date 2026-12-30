const LOCK = "wynd-records";
/** For a tab that the browser froze while it held the lock. */
const LOCK_WAIT_MS = 5000;

let last: Promise<unknown> = Promise.resolve();

/**
 * One at a time, over all tabs. The first record of a device creates its user,
 * and a second one sent before that answer would create another.
 */
async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const turn = last.then(async () => {
    if (!("locks" in navigator)) return work();
    let started = false;
    const start = () => {
      started = true;
      return work();
    };
    try {
      return await navigator.locks.request(
        LOCK,
        { signal: AbortSignal.timeout(LOCK_WAIT_MS) },
        start,
      );
    } catch (error) {
      if (started) throw error;
      return start();
    }
  });
  last = turn.catch(() => {});
  return turn;
}

/**
 * Sends a record of the user. `UnknownUser` means that the user became part of
 * an account in the meantime: the next request has the session of that one.
 */
export const sendRecord = <T extends Readonly<{ kind: string }>>(
  send: () => Promise<T>,
): Promise<T> =>
  inTurn(async () => {
    const result = await send();
    return result.kind === "UnknownUser" ? send() : result;
  });
