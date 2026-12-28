import { isDeepStrictEqual } from "node:util";
import type { Result } from "@repo/core/lib/result";
import { dataIntegrityError } from "../errors";

/**
 * Builds an aggregate from a row, which must hold only valid values.
 *
 * The aggregate has to give the same row back. That finds what the types leave
 * out or a factory corrects: a column that this form of the aggregate does not
 * have, an empty text in place of `null`, whitespace around a name.
 */
export function rehydrate<TRow, T>(
  label: string,
  row: TRow,
  build: () => T,
  toRow: (aggregate: T) => TRow,
): T {
  try {
    const aggregate = build();
    check(
      isDeepStrictEqual(toRow(aggregate), row),
      "The row is not in the form the app writes",
    );
    return aggregate;
  } catch (error) {
    throw dataIntegrityError(`Stored ${label} is invalid`, error);
  }
}

export function check(holds: boolean, message: string): void {
  if (!holds) throw new Error(message);
}

export function valid<T, E>(result: Result<T, E>): NonNullable<T> {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return present(result.value);
}

export function present<T>(value: T): NonNullable<T> {
  if (value === null || value === undefined) {
    throw new Error("A required value is missing");
  }
  return value;
}

export function validVersion(version: number): number {
  check(Number.isInteger(version) && version >= 1, "The version is below 1");
  return version;
}

export function checkUnique(values: readonly string[], message: string): void {
  check(new Set(values).size === values.length, message);
}
