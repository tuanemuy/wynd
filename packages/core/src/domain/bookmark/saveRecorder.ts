import { type LiveStore, Store } from "@repo/core/domain/store/entity";
import { RegistrationReview } from "@repo/core/domain/store/registrationReview";
import { err, ok, type Result } from "@repo/core/lib/result";
import type { Save } from "./entity";
import type { AlreadySaved } from "./ports/saveRepository";
import type { BookmarkTx } from "./transaction";

export type UnknownUser = Readonly<{ kind: "UnknownUser" }>;
export type NotSavable = Readonly<{ kind: "NotSavable" }>;

export const SaveRecorder = {
  /**
   * Adds the save of a user, and lists the store when that was the save it
   * waited for. A store that is saved already is `AlreadySaved`, also when it
   * can't be saved any more.
   */
  add: async (
    tx: BookmarkTx,
    save: Save,
    store: LiveStore,
  ): Promise<Result<LiveStore, UnknownUser | NotSavable | AlreadySaved>> => {
    if (!(await tx.users.exists(save.userId))) {
      return err({ kind: "UnknownUser" });
    }
    if (await tx.saves.find(save.userId, store.id)) {
      return err({ kind: "AlreadySaved" });
    }
    if (!Store.isSavable(store)) return err({ kind: "NotSavable" });
    const inserted = await tx.saves.insert(save);
    return inserted.ok
      ? ok(await RegistrationReview.apply(tx, store, null))
      : inserted;
  },
};
