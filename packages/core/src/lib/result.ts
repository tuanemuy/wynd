/**
 * An expected outcome of a domain behavior or a port. Defects and outages are
 * thrown instead.
 */
export type Result<T, E> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; error: E }>;

type Ok<T> = Extract<Result<T, never>, { ok: true }>;
type Err<E> = Extract<Result<never, E>, { ok: false }>;

export function ok(): Ok<void>;
export function ok<T>(value: T): Ok<T>;
export function ok(value?: unknown): Ok<unknown> {
  return { ok: true, value };
}

export function err<E>(error: E): Err<E> {
  return { ok: false, error };
}
