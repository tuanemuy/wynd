/** A `limit` outside of the range of the port is a defect of the caller. */
export function limitWithin(limit: number, max: number): number {
  if (!Number.isInteger(limit) || limit < 1 || limit > max) {
    throw new Error(`The limit must be 1 to ${max}, but was ${limit}`);
  }
  return limit;
}
