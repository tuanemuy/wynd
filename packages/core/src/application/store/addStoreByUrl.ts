import type { AdminActor } from "@repo/core/domain/shared/actor";
import { StoreId } from "@repo/core/domain/shared/id";
import { StoreIntake } from "@repo/core/domain/store/storeIntake";
import type { StoreTx } from "@repo/core/domain/store/transaction";
import {
  type InvalidUrl,
  StoreLink,
} from "@repo/core/domain/store/valueObject";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";

export type AddStoreByUrlResult =
  | Readonly<{ kind: "Created" | "Existing"; storeId: StoreId }>
  | InvalidUrl
  | ConflictResult;

export async function addStoreByUrl({
  container: {
    unitsOfWork,
    repositories,
    profiles,
    places,
    images,
    clock,
    idGenerator,
  },
  input: { url },
}: ServiceArgs<{
  admin: AdminActor;
  url: string;
}>): Promise<AddStoreByUrlResult> {
  const parsed = StoreLink.parse(url);
  if (!parsed.ok) return parsed.error;
  const link = parsed.value;
  const resolved = await StoreIntake.resolve(
    repositories.stores,
    { profiles, places, images },
    link,
    { name: null, address: null, near: null, place: null, extraLinks: [] },
  );
  const made = { id: StoreId.create(idGenerator.newId()), now: clock.now() };
  return runUnitOfWork<StoreTx, AddStoreByUrlResult>(
    unitsOfWork.store,
    async (tx) => {
      const { store, created } = await StoreIntake.accept(
        tx,
        link,
        resolved,
        "admin",
        made,
      );
      return { kind: created ? "Created" : "Existing", storeId: store.id };
    },
  );
}
