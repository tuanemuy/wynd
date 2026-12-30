import { hasBrand } from "@repo/core/lib/error";

const CONFLICT = Symbol.for("@repo/core/Conflict");
const NESTED_UNIT_OF_WORK = Symbol.for("@repo/core/NestedUnitOfWork");

/**
 * Commits every write of a scope or none of them. `Tx` is the set of
 * repositories the using domain needs.
 *
 * Scopes open at the same time end as if they had run one after another,
 * whatever their `Tx` is. Contention shows only as `work` being called again
 * from the start, so `work` must not have effects outside the scope.
 */
export interface UnitOfWork<Tx> {
  /**
   * Commits when `work` returns, rolls back and rethrows when it throws. An
   * error a repository returns does not roll back by itself.
   *
   * @throws {Conflict} when contention lasts through three re-runs.
   * @throws {NestedUnitOfWork} when called inside another scope.
   */
  run<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export class Conflict extends Error {
  override readonly name = "Conflict";
  readonly [CONFLICT] = true;
}

export function isConflict(error: unknown): error is Conflict {
  return hasBrand(error, CONFLICT);
}

export class NestedUnitOfWork extends Error {
  override readonly name = "NestedUnitOfWork";
  readonly [NESTED_UNIT_OF_WORK] = true;
}

export function isNestedUnitOfWork(error: unknown): error is NestedUnitOfWork {
  return hasBrand(error, NESTED_UNIT_OF_WORK);
}
