import type { OwnerActor } from "@repo/core/domain/shared/actor";
import type { GeoPoint } from "@repo/core/domain/shared/geo";
import type { StoreId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import { Conflict } from "@repo/core/domain/shared/ports/unitOfWork";
import { type LiveStore, Store } from "./entity";
import type { ImageStorage } from "./ports/imageStorage";
import type { LinkProfileSource } from "./ports/linkProfileSource";
import type { PlaceDirectory, PlaceMatch } from "./ports/placeDirectory";
import type { StoreRepository } from "./ports/storeRepository";
import { type IntakeOrigin, RegistrationPolicy } from "./registrationPolicy";
import { RegistrationReview } from "./registrationReview";
import { StoreIdentity } from "./storeIdentity";
import type { StoreTx } from "./transaction";
import {
  type ImageKey,
  type IntakeFacts,
  StoreLink,
  StoreName,
  StoreProfile,
} from "./valueObject";

export type IntakeHints = Readonly<{
  name: string | null;
  address: string | null;
  near: GeoPoint | null;
  /** The place, when it is known already. */
  place: PlaceMatch | null;
  extraLinks: readonly StoreLink[];
}>;

export type IntakeSources = Readonly<{
  profiles: LinkProfileSource;
  places: Pick<PlaceDirectory, "lookup">;
  images: Pick<ImageStorage, "putFromUrl">;
}>;

export type ResolvedIntake =
  /** `facts` are there when the store was found by them, not by the link. */
  | Readonly<{
      kind: "existing";
      store: LiveStore;
      facts: IntakeFacts | null;
    }>
  | Readonly<{ kind: "new"; facts: IntakeFacts }>;

const NO_HINTS: IntakeHints = {
  name: null,
  address: null,
  near: null,
  place: null,
  extraLinks: [],
};

const firstName = (
  candidates: readonly (string | null | undefined)[],
): StoreName | null => {
  for (const candidate of candidates) {
    const parsed = StoreName.parse(candidate ?? "");
    if (parsed.ok && parsed.value) return parsed.value;
  }
  return null;
};

function profileOf(
  iconKey: ImageKey | null,
  bio: string | null,
): StoreProfile | null {
  const profile = StoreProfile.create({ iconKey, bio });
  if (profile.ok) return profile.value;
  // The bio is not one we can hold. The icon still is.
  const withoutBio = StoreProfile.create({ iconKey, bio: null });
  return withoutBio.ok ? withoutBio.value : null;
}

/** Saves over a store that this scope read, so no one can have changed it. */
async function saveInScope(
  { stores }: StoreTx,
  store: LiveStore,
  expectedVersion: number | null,
): Promise<LiveStore> {
  const saved = await stores.save(store, expectedVersion);
  if (!saved.ok) throw new Error(`Intake failed: ${saved.error.kind}`);
  return { ...store, version: saved.value.version };
}

export const StoreIntake = {
  /**
   * Finds the store of a link, or what is known about a new one. Call it before
   * the scope: it asks services on the network. It writes no store, but it may
   * leave an image that no store uses.
   */
  resolve: async (
    stores: Pick<StoreRepository, "findByLinkKey" | "findByPlaceRef">,
    sources: IntakeSources,
    link: StoreLink,
    hints: IntakeHints,
  ): Promise<ResolvedIntake> => {
    const known = await StoreIdentity.findExisting(stores, [link], null);
    if (known) return { kind: "existing", store: known, facts: null };
    const facts = await StoreIntake.fill(sources, link, hints);
    const { links, placeRef } = facts;
    const store = await StoreIdentity.findExisting(stores, links, placeRef);
    return store ? { kind: "existing", store, facts } : { kind: "new", facts };
  },

  /** A service that is not available only leaves its facts out. */
  fill: async (
    { profiles, places, images }: IntakeSources,
    link: StoreLink,
    hints: IntakeHints,
  ): Promise<IntakeFacts> => {
    const fetched = await profiles.fetch(link);
    const account = fetched.ok ? fetched.value : null;
    const findPlace = async () => {
      if (hints.place) return hints.place;
      const found = await places.lookup({
        name: hints.name ?? account?.displayName ?? null,
        address: hints.address,
        text: account?.bio ?? null,
        near: hints.near,
      });
      return found.ok ? found.value : null;
    };
    const takeIcon = async () => {
      if (!account?.iconUrl) return null;
      const icon = await images.putFromUrl(account.iconUrl);
      return icon.ok ? icon.value : null;
    };
    const [match, iconKey] = await Promise.all([findPlace(), takeIcon()]);

    const keys = new Set([link.key]);
    const extraLinks = hints.extraLinks.filter(({ key }) => {
      const isNew = !keys.has(key);
      keys.add(key);
      return isNew;
    });
    return {
      links: [link, ...extraLinks],
      name: firstName([match?.name, account?.displayName, hints.name]),
      place: match?.place ?? null,
      placeRef: match?.placeRef ?? null,
      category: match?.categoryHint ?? "other",
      profile: profileOf(iconKey, account?.bio ?? null),
      favored: RegistrationPolicy.favors(link, account?.professional ?? false),
    };
  },

  /**
   * What is known about the store of an owner that is not registered. The owner
   * signed in with a professional account, whatever the profile says.
   */
  prefillForOwner: async (
    sources: IntakeSources,
    owner: OwnerActor,
  ): Promise<IntakeFacts> => {
    const link = StoreLink.forOwner(owner);
    return {
      ...(await StoreIntake.fill(sources, link, NO_HINTS)),
      favored: RegistrationPolicy.favors(link, true),
    };
  },

  /**
   * Settles in the scope what `resolve` found before it. `id` and `now` are for
   * a store that is made here.
   *
   * @throws {Conflict} when the link was taken off the store it was found on.
   */
  accept: async (
    tx: StoreTx,
    link: StoreLink,
    { facts }: ResolvedIntake,
    origin: IntakeOrigin,
    { id, now }: Readonly<{ id: StoreId; now: Instant }>,
  ): Promise<Readonly<{ store: LiveStore; created: boolean }>> => {
    const store = await StoreIdentity.findExisting(
      tx.stores,
      facts?.links ?? [link],
      facts?.placeRef ?? null,
    );
    if (!facts) {
      if (!store) throw new Conflict();
      return { store, created: false };
    }
    if (!store) {
      const created = Store.createFromIntake(id, facts, origin, now);
      return { store: await saveInScope(tx, created, null), created: true };
    }
    const links: StoreLink[] = [];
    for (const added of facts.links) {
      const holder = await tx.stores.findByLinkKey(added.key);
      if (!holder || holder.id === store.id) links.push(added);
    }
    const extended = await saveInScope(
      tx,
      Store.addSources(store, { ...facts, links }),
      store.version,
    );
    return {
      store: await RegistrationReview.apply(tx, extended, origin),
      created: false,
    };
  },
};
