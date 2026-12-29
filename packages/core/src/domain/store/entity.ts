import { createHash } from "node:crypto";
import type { OwnerIdentity } from "@repo/core/domain/shared/actor";
import type { StoreId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import { type IntakeOrigin, RegistrationPolicy } from "./registrationPolicy";
import type {
  Category,
  ImageKey,
  IntakeFacts,
  LinkKey,
  Place,
  PreviewContent,
  SourceFacts,
  StoreLink,
  StoreName,
} from "./valueObject";

/**
 * The keys of `links` do not repeat, and the first is the link the store was
 * created from. `favored` means that the store is known to hold a link of an
 * account the registration policy favors.
 */
type StoreBase = SourceFacts &
  Readonly<{
    id: StoreId;
    category: Category;
    createdAt: Instant;
    /** Set by `StoreRepository.save`. */
    version: number;
  }>;

export type DraftStatus = Readonly<
  | { kind: "awaitingConfirmation"; place: Place }
  | { kind: "awaitingAddress" }
  | { kind: "rejected"; place: Place | null }
>;

export type DraftStore = StoreBase &
  Readonly<{ kind: "draft"; name: StoreName | null; status: DraftStatus }>;

export type Ownership = Readonly<{
  identity: OwnerIdentity;
  /** The key of the owner's own link, which the store holds. */
  linkKey: LinkKey;
  photoKey: ImageKey | null;
}>;

/** A store awaiting review has no owner. */
export type Publication = Readonly<
  | { status: { kind: "listed"; review: "awaitingReview" }; ownership: null }
  | {
      status:
        | { kind: "listed"; review: "settled" }
        | { kind: "closed" }
        | { kind: "withdrawn"; wasClosed: boolean };
      ownership: Ownership | null;
    }
>;

export type PublishedStore = StoreBase &
  Readonly<{ kind: "published"; name: StoreName; place: Place }> &
  Publication;

/** A duplicate that only points to the store it was merged into. */
export type MergedStore = Readonly<{
  kind: "merged";
  id: StoreId;
  mergedInto: StoreId;
  version: number;
}>;

export type LiveStore = DraftStore | PublishedStore;
export type Store = LiveStore | MergedStore;

/** The states of the stores that the nearby screen and the name search show. */
export const EXPLORABLE_STATUSES = [
  "listed",
] as const satisfies readonly PublishedStore["status"]["kind"][];

const isOneOf = <T extends string>(
  values: readonly T[],
  value: string,
): value is T => (values as readonly string[]).includes(value);

/** What the people who saved a store see of its state. */
export type SavedStatus =
  | "listed"
  | "closed"
  | "withdrawn"
  | "awaiting"
  | "rejected";

export type PublicStore = PublishedStore &
  Readonly<{ status: { kind: "listed" | "closed" } }>;

/** Sources to add to a store, which may hold all of their links already. */
type AddedSources = Omit<SourceFacts, "links"> &
  Readonly<{ links: readonly StoreLink[] }>;

const waitingWith = (place: Place | null): DraftStatus =>
  place ? { kind: "awaitingConfirmation", place } : { kind: "awaitingAddress" };

/** The form of a store that the registration policy lists. */
const listByPolicy = (
  store: LiveStore,
  facts: Readonly<{ name: StoreName; place: Place }>,
): PublishedStore => ({
  ...store,
  ...facts,
  kind: "published",
  status: { kind: "listed", review: "awaitingReview" },
  ownership: null,
});

export const Store = {
  isExplorable: (store: Store): boolean =>
    store.kind === "published" &&
    isOneOf(EXPLORABLE_STATUSES, store.status.kind),

  /** Whether everyone may see the page of the store. */
  isPublic: (store: Store): store is PublicStore =>
    store.kind === "published" &&
    (store.status.kind === "listed" || store.status.kind === "closed"),

  /** Whether a user may add the store to the saves. */
  isSavable: (store: Store): boolean =>
    store.kind === "draft"
      ? store.status.kind !== "rejected"
      : Store.isPublic(store),

  savedStatus: (store: LiveStore): SavedStatus => {
    if (store.kind === "published") return store.status.kind;
    return store.status.kind === "rejected" ? "rejected" : "awaiting";
  },

  placeOf: (store: LiveStore): Place | null => {
    if (store.kind === "published") return store.place;
    return store.status.kind === "awaitingAddress" ? null : store.status.place;
  },

  /**
   * Lists a store that awaits confirmation once it meets the registration
   * policy. Returns any other store as it is.
   */
  reconsider: (store: LiveStore, saverCount: number): LiveStore => {
    if (store.kind !== "draft" || store.status.kind !== "awaitingConfirmation")
      return store;
    const { name, favored } = store;
    const facts = { name, place: store.status.place };
    return RegistrationPolicy.decide({ ...facts, favored }, saverCount) ===
      "listed" && RegistrationPolicy.hasListingFacts(facts)
      ? listByPolicy(store, facts)
      : store;
  },

  createFromIntake: (
    id: StoreId,
    { name, place, category, links, placeRef, profile, favored }: IntakeFacts,
    origin: IntakeOrigin,
    now: Instant,
  ): LiveStore => {
    const draft: DraftStore = {
      kind: "draft",
      id,
      name,
      category,
      links,
      placeRef,
      profile,
      favored,
      status: waitingWith(place),
      createdAt: now,
      version: 0,
    };
    return Store.reconsider(draft, RegistrationPolicy.saversAtCreation(origin));
  },

  /** What the first one has stays, and the second one adds to it. */
  combineSources: (primary: SourceFacts, secondary: AddedSources) => {
    const keys = primary.links.map(({ key }) => key);
    const added = secondary.links.filter(({ key }) => !keys.includes(key));
    return {
      links: [...primary.links, ...added],
      placeRef: primary.placeRef ?? secondary.placeRef,
      profile: primary.profile ?? secondary.profile,
      favored: primary.favored || secondary.favored,
    } satisfies SourceFacts;
  },

  /**
   * Adds what an intake found to a store that was there already. A place only
   * fills in one that is missing.
   */
  addSources: (
    store: LiveStore,
    facts: AddedSources & Pick<IntakeFacts, "name" | "place">,
  ): LiveStore => {
    const combined = { ...store, ...Store.combineSources(store, facts) };
    return combined.kind === "draft" &&
      combined.status.kind === "awaitingAddress" &&
      facts.place
      ? {
          ...combined,
          name: combined.name ?? facts.name,
          status: waitingWith(facts.place),
        }
      : combined;
  },

  googleMapsUrl: ({ name, place }: PublishedStore): string =>
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${place.address}`)}`,

  preview: ({
    id,
    name,
    category,
    place: { location },
    ownership,
  }: PublishedStore): PreviewContent => {
    const photoKey = ownership?.photoKey ?? null;
    const shown = [name, category, location.lat, location.lng, photoKey];
    return {
      storeId: id,
      revision: createHash("sha256")
        .update(JSON.stringify(shown))
        .digest("base64url"),
      name,
      category,
      location,
      photoKey,
    };
  },
};
