import type { Result } from "@repo/core/lib/result";
import { dataIntegrityError } from "../errors";

/** Builds an aggregate from a row, which must hold only valid values. */
export function rehydrate<T>(label: string, build: () => T): T {
  try {
    return build();
  } catch (error) {
    throw dataIntegrityError(`Stored ${label} is invalid`, error);
  }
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
