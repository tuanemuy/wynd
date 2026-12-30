import {
  addStore,
  at,
  guest,
  loginLink,
  member,
  memo,
  publishedStore,
  repositories,
  save,
  storeId,
  unwrapVoid,
  userId,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import type { Save, Visit } from "@repo/core/domain/bookmark/entity";
import { VisitId } from "@repo/core/domain/bookmark/valueObject";
import type { Store } from "@repo/core/domain/store/entity";
import { container as real } from "../../__tests__/container";
import { completeLogin } from "../../account/completeLogin";
import type { Container } from "../../di/types";

/** The user U1 and the store S1 of the test cases. */
export const U1 = userId(1);
export const S1 = storeId(1);

export const V1 = VisitId.create("V1");
export const V2 = VisitId.create("V2");

export const visitAt = (id: string, time: string): Visit => ({
  id: VisitId.create(id),
  visitedAt: new Date(time),
});

export const TERRACE = memo("テラス席");

/** Runs with the given time and new id. */
export const container = (
  now = "2026-05-02T12:00Z",
  id: string = V1,
): Container => ({
  ...real,
  clock: { now: () => new Date(now) },
  idGenerator: { newId: () => id },
});

/** Adds the stores, the guests 1 to 3 and the saves. */
export async function seed(
  stores: readonly Store[],
  saves: readonly Save[] = [],
): Promise<void> {
  for (const store of stores) await addStore(store);
  for (const n of [1, 2, 3]) {
    unwrapVoid(await repositories.users.insert(guest(n)));
  }
  for (const each of saves) {
    unwrapVoid(await repositories.saves.insert(each));
  }
}

/** Replaces a stored store, as when its state changes after it was saved. */
export async function change(store: Store): Promise<void> {
  const result = await repositories.stores.save(store, 1);
  if (!result.ok) throw new Error(result.error.kind);
}

/** The guest 8 logs in to the account 9, and is gone after that. */
export async function seedGoneGuest(): Promise<void> {
  await addStore(publishedStore(1));
  unwrapVoid(await repositories.users.insert(guest(8)));
  unwrapVoid(await repositories.users.insert(member(9, "a@example.com")));
  unwrapVoid(await repositories.saves.insert(save(8, 1)));
  const { token, hash } = real.tokenGenerator.generate();
  await repositories.loginLinks.insert({ ...loginLink("-"), tokenHash: hash });
  const result = await completeLogin({
    container: { ...real, clock: { now: () => at("10:05") } },
    input: {
      linkToken: token,
      viewer: { kind: "guest", userId: userId(8) },
      sessionToken: null,
    },
  });
  if (result.kind !== "LoggedIn") throw new Error(result.kind);
}

export const find = (user = U1, store = S1) =>
  repositories.saves.find(user, store);
export const counts = (store = S1) => repositories.saves.countByStore(store);
