import { AsyncLocalStorage } from "node:async_hooks";
import type { D1Database } from "@cloudflare/workers-types";
import {
  Conflict,
  NestedUnitOfWork,
  type UnitOfWork,
} from "@repo/core/domain/shared/ports/unitOfWork";
import { databaseError } from "./errors";
import { Scope } from "./scope";

const UNIT_OF_WORK_RETRIES = 3;
const SINGLE_CALL_RETRIES = 20;

const MAX_BACKOFF_MS = 200;

// SSR and RSC load this module separately, so the store is on `globalThis`.
const RUNNING = Symbol.for("@repo/core/runningUnitOfWork");
const globals = globalThis as { [RUNNING]?: AsyncLocalStorage<true> };
globals[RUNNING] ??= new AsyncLocalStorage<true>();
const running = globals[RUNNING];

function backoff(retry: number): Promise<void> {
  const ceiling = Math.min(MAX_BACKOFF_MS, 5 * 2 ** retry);
  return new Promise((resolve) => setTimeout(resolve, Math.random() * ceiling));
}

type Attempt<T> = { settled: true; value: T } | { settled: false };

async function attempt<T>(
  scope: Scope,
  work: (scope: Scope) => Promise<T>,
): Promise<Attempt<T>> {
  let value: T;
  try {
    value = await work(scope);
  } catch (error) {
    // What `work` read may have changed between two reads, and an error drawn
    // from such a mix is not a result.
    if (await holdsAfter(error, scope)) throw error;
    return { settled: false };
  }
  return (await scope.commit()) ? { settled: true, value } : { settled: false };
}

async function holdsAfter(thrown: unknown, scope: Scope): Promise<boolean> {
  try {
    return await scope.rollback();
  } catch (failure) {
    throw databaseError(
      "A unit of work threw, and then its reads could not be validated",
      new AggregateError([thrown, failure]),
    );
  }
}

async function runInScope<T>(
  d1: D1Database,
  work: (scope: Scope) => Promise<T>,
  retries: number,
  exhausted: () => Error,
): Promise<T> {
  for (let retry = 0; retry <= retries; retry += 1) {
    if (retry > 0) await backoff(retry);
    const result = await attempt(new Scope(d1), work);
    if (result.settled) return result.value;
  }
  throw exhausted();
}

export function createUnitOfWork<Tx>(
  d1: D1Database,
  createTx: (scope: Scope) => Tx,
): UnitOfWork<Tx> {
  return {
    run: async (work) => {
      if (running.getStore()) {
        throw new NestedUnitOfWork("A unit of work cannot run inside another");
      }
      return runInScope(
        d1,
        (scope) => running.run(true, () => work(createTx(scope))),
        UNIT_OF_WORK_RETRIES,
        () => new Conflict("Other units of work kept changing the same data"),
      );
    },
  };
}

type AsyncMethods<T> = {
  readonly [K in keyof T]: (...args: never[]) => Promise<unknown>;
};

/**
 * The repository for use outside a unit of work: each call is a scope of its
 * own, which sees and commits only what the call does.
 */
export function createRepository<T extends AsyncMethods<T>>(
  d1: D1Database,
  create: (scope: Scope) => T,
): T {
  const methods = Object.keys(create(new Scope(d1))) as (keyof T)[];
  return Object.fromEntries(
    methods.map((method) => [
      method,
      (...args: never[]) =>
        runInScope(
          d1,
          (scope) => create(scope)[method](...args),
          SINGLE_CALL_RETRIES,
          () => databaseError("Other writes kept changing the same data"),
        ),
    ]),
  ) as T;
}
