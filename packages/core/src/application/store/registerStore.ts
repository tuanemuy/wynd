import type { AdminActor } from "@repo/core/domain/shared/actor";
import {
  type MissingFacts,
  type NotRegistrable,
  type PublishedStore,
  Store,
} from "@repo/core/domain/store/entity";
import { ok, type Result } from "@repo/core/lib/result";
import type { ServiceArgs } from "../types";
import { changeStore, type OpenedStore, type StaleStore } from "./changeStore";
import {
  resolveFacts,
  type StoreFactsError,
  type StoreFactsInput,
} from "./storeFacts";

export type RegisterStoreResult =
  | Readonly<{ kind: "Registered" }>
  | MissingFacts
  | NotRegistrable
  | StoreFactsError
  | StaleStore;

export async function registerStore({
  container: { repositories, places },
  input: { admin, facts, ...opened },
}: ServiceArgs<
  OpenedStore &
    Readonly<{
      admin: AdminActor;
      /** Corrects the store first. `null` registers it as it is. */
      facts: StoreFactsInput | null;
    }>
>): Promise<RegisterStoreResult> {
  const changed = await changeStore(
    repositories.stores,
    opened,
    async (
      store,
    ): Promise<
      Result<PublishedStore, MissingFacts | NotRegistrable | StoreFactsError>
    > => {
      const resolved = facts
        ? await resolveFacts(places, store, facts)
        : ok(null);
      if (!resolved.ok) return resolved;
      return Store.register(store, resolved.value, admin);
    },
  );
  return changed.ok ? { kind: "Registered" } : changed.error;
}
