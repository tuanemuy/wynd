/**
 * Joins the calls that are made at the same time. A caller can then ask about
 * many items one by one at the cost of a single query.
 */
export function joined<K, V>(
  readAll: (keys: readonly K[]) => Promise<(key: K) => V>,
): (key: K) => Promise<V> {
  let waiting: { keys: K[]; answers: Promise<(key: K) => V> } | null = null;
  return async (key) => {
    if (!waiting) {
      const keys: K[] = [];
      const answers = Promise.resolve().then(() => {
        waiting = null;
        return readAll(keys);
      });
      waiting = { keys, answers };
    }
    waiting.keys.push(key);
    return (await waiting.answers)(key);
  };
}
