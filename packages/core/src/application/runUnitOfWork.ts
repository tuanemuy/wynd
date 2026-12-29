import {
  isConflict,
  type UnitOfWork,
} from "@repo/core/domain/shared/ports/unitOfWork";

/** The result of a usecase that other writes kept getting in the way of. */
export type ConflictResult = Readonly<{ kind: "Conflict" }>;

/**
 * Runs the scope of a usecase and turns `Conflict` into a result. `rollBack`
 * undoes what the scope wrote and makes its argument the result.
 */
export async function runUnitOfWork<Tx, T>(
  unitOfWork: UnitOfWork<Tx>,
  work: (tx: Tx, rollBack: (result: T) => never) => Promise<T>,
): Promise<T | ConflictResult> {
  let rolledBack: Readonly<{ signal: Error; result: T }> | null = null;
  const rollBack = (result: T): never => {
    const signal = new Error("The usecase rolled back");
    rolledBack = { signal, result };
    throw signal;
  };
  try {
    return await unitOfWork.run((tx) => work(tx, rollBack));
  } catch (error) {
    const last = rolledBack as Readonly<{ signal: Error; result: T }> | null;
    if (last && error === last.signal) return last.result;
    if (isConflict(error)) return { kind: "Conflict" };
    throw error;
  }
}
