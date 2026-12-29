import {
  addStore,
  guest,
  memo,
  publishedStore,
  repositories,
  save,
  storeId,
  unitsOfWork,
  unwrapVoid,
  userId,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import type { Save, Visit } from "@repo/core/domain/bookmark/entity";
import { VisitId } from "@repo/core/domain/bookmark/valueObject";
import type { Store } from "@repo/core/domain/store/entity";
import { container as real } from "../../__tests__/container";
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

/** The account 9 takes over the records of the guest 8, who then is gone. */
export async function seedGoneGuest(): Promise<void> {
  await addStore(publishedStore(1));
  unwrapVoid(await repositories.users.insert(guest(8)));
  unwrapVoid(await repositories.users.insert(guest(9)));
  unwrapVoid(await repositories.saves.insert(save(8, 1)));
  await unitsOfWork.account.run(async ({ users, attachments }) => {
    await attachments.moveTo(userId(8), userId(9));
    await users.delete(userId(8));
  });
}

export const find = (user = U1, store = S1) =>
  repositories.saves.find(user, store);
export const counts = (store = S1) => repositories.saves.countByStore(store);
