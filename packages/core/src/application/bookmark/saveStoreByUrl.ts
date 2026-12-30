import { Save } from "@repo/core/domain/bookmark/entity";
import { SaveRecorder } from "@repo/core/domain/bookmark/saveRecorder";
import type { BookmarkTx } from "@repo/core/domain/bookmark/transaction";
import type { GeoPoint } from "@repo/core/domain/shared/geo";
import { StoreId, type UserId } from "@repo/core/domain/shared/id";
import { Store } from "@repo/core/domain/store/entity";
import { StoreIntake } from "@repo/core/domain/store/storeIntake";
import { StoreLink } from "@repo/core/domain/store/valueObject";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";

export type SaveStoreByUrlResult =
  /** `isPublic` tells whether the store has a page that everyone may see. */
  | Readonly<{
      kind: "Saved";
      storeId: StoreId;
      created: boolean;
      isPublic: boolean;
    }>
  | Readonly<{ kind: "AlreadySaved"; storeId: StoreId; isPublic: boolean }>
  | Readonly<{ kind: "NotSavable" }>
  | Readonly<{ kind: "InvalidUrl" }>
  | Readonly<{ kind: "UnknownUser" }>
  | ConflictResult;

export async function saveStoreByUrl({
  container: {
    unitsOfWork,
    repositories,
    profiles,
    places,
    images,
    clock,
    idGenerator,
  },
  input: { userId, url, name, address, near },
}: ServiceArgs<{
  userId: UserId;
  url: string;
  /** What the user knows, to find the place with. */
  name: string | null;
  address: string | null;
  /** The center of what the user looks at. */
  near: GeoPoint | null;
}>): Promise<SaveStoreByUrlResult> {
  const parsed = StoreLink.parse(url);
  if (!parsed.ok) return parsed.error;
  const link = parsed.value;
  const resolved = await StoreIntake.resolve(
    repositories.stores,
    { profiles, places, images },
    link,
    { name, address, near, place: null, extraLinks: [] },
  );
  const made = { id: StoreId.create(idGenerator.newId()), now: clock.now() };
  return runUnitOfWork<BookmarkTx, SaveStoreByUrlResult>(
    unitsOfWork.bookmark,
    async (tx, rollBack) => {
      const { store, created } = await StoreIntake.accept(
        tx,
        link,
        resolved,
        "userSave",
        made,
      );
      const added = await SaveRecorder.add(
        tx,
        Save.create(userId, store.id, made.now),
        store,
      );
      if (added.ok) {
        return {
          kind: "Saved",
          storeId: store.id,
          created,
          isPublic: Store.isPublic(added.value),
        };
      }
      return rollBack(
        added.error.kind === "AlreadySaved"
          ? {
              kind: "AlreadySaved",
              storeId: store.id,
              isPublic: Store.isPublic(store),
            }
          : added.error,
      );
    },
  );
}
