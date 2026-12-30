/** Counts what one source does, to slow down who does it without end. */
export interface RateLimiter {
  /** Counts one more for `key`. `false` when it was one too many. */
  allows(key: string): Promise<boolean>;
}
