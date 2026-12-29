import type { OwnerActor } from "@repo/core/domain/shared/actor";
import type { StoreId } from "@repo/core/domain/shared/id";
import { Store } from "@repo/core/domain/store/entity";
import { OwnerStoreFinder } from "@repo/core/domain/store/ownerStoreFinder";
import { StoreIntake } from "@repo/core/domain/store/storeIntake";
import type { Category } from "@repo/core/domain/store/valueObject";
import type { ServiceArgs } from "../types";
import { type AdminStoreView, toAdminView } from "./adminStoreView";

export type OwnedStoreView = Omit<AdminStoreView, "removable">;

/** What the form to register a store starts with. */
export type RegistrationView = Readonly<{
  /** `null` when nobody added the store yet. */
  storeId: StoreId | null;
  name: string | null;
  address: string | null;
  location: Readonly<{ lat: number; lng: number }> | null;
  category: Category;
  iconUrl: string | null;
  bio: string | null;
}>;

export type FindOwnerStoreResult =
  | Readonly<{ kind: "Owned"; store: OwnedStoreView }>
  | Readonly<{ kind: "Claimable" | "NotClaimable"; storeId: StoreId }>
  | Readonly<{ kind: "Unregistered"; registration: RegistrationView }>;

/** The store of the owner who signed in, and what they can do about it. */
export async function findOwnerStore({
  container: { repositories, profiles, places, images },
  input: { owner },
}: ServiceArgs<{ owner: OwnerActor }>): Promise<FindOwnerStoreResult> {
  const found = await OwnerStoreFinder.find(repositories.stores, owner);
  switch (found.kind) {
    case "owned": {
      const { removable: _, ...store } = toAdminView(found.store, images);
      return { kind: "Owned", store };
    }
    case "claimable":
      return { kind: "Claimable", storeId: found.store.id };
    case "notClaimable":
      return { kind: "NotClaimable", storeId: found.store.id };
    case "unregistered": {
      const sources = { profiles, places, images };
      const base = await StoreIntake.prefillForOwner(sources, owner);
      const facts = Store.registrationFacts(found.store, base);
      const location = facts.place?.location ?? null;
      const iconKey = facts.profile?.iconKey ?? null;
      return {
        kind: "Unregistered",
        registration: {
          storeId: found.store?.id ?? null,
          name: facts.name,
          address: facts.place?.address ?? null,
          location: location && { lat: location.lat, lng: location.lng },
          category: facts.category,
          iconUrl: iconKey && images.publicUrl(iconKey),
          bio: facts.profile?.bio ?? null,
        },
      };
    }
  }
}
