import { createHash } from "node:crypto";
import type {
  AdminActor,
  OwnerActor,
  OwnerIdentity,
  StoreManager,
} from "@repo/core/domain/shared/actor";
import type { GeoPoint } from "@repo/core/domain/shared/geo";
import type { StoreId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import { err, ok, type Result } from "@repo/core/lib/result";
import { type IntakeOrigin, RegistrationPolicy } from "./registrationPolicy";
import {
  type Address,
  type Category,
  type ImageKey,
  type IntakeFacts,
  type LinkKey,
  type Place,
  type PreviewContent,
  type SourceFacts,
  type StoreFacts,
  StoreLink,
  type StoreName,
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

type VerifiedStore = PublishedStore & Readonly<{ ownership: Ownership }>;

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

/** The states and the review of the stores that wait for an admin. */
export const QUEUED_STATUSES = [
  "awaitingConfirmation",
  "awaitingAddress",
] as const satisfies readonly DraftStatus["kind"][];
export const QUEUED_REVIEW = "awaitingReview";

export type Forbidden = Readonly<{ kind: "Forbidden" }>;
export type MissingFacts = Readonly<{ kind: "MissingFacts" }>;
export type NotRegistrable = Readonly<{ kind: "NotRegistrable" }>;
export type NotRejectable = Readonly<{ kind: "NotRejectable" }>;
export type NotAwaitingReview = Readonly<{ kind: "NotAwaitingReview" }>;
export type NotClosable = Readonly<{ kind: "NotClosable" }>;
export type NotReopenable = Readonly<{ kind: "NotReopenable" }>;
export type NotRemovable = Readonly<{ kind: "NotRemovable" }>;
export type NotRevocable = Readonly<{ kind: "NotRevocable" }>;
export type NotClaimable = Readonly<{ kind: "NotClaimable" }>;
export type NotWithdrawable = Readonly<{ kind: "NotWithdrawable" }>;
export type NotWithdrawn = Readonly<{ kind: "NotWithdrawn" }>;
export type NotMergeable = Readonly<{ kind: "NotMergeable" }>;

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

/** What every form of a store has, without what only one form has. */
const baseOf = ({
  id,
  links,
  category,
  profile,
  placeRef,
  favored,
  createdAt,
  version,
}: LiveStore): StoreBase => ({
  id,
  links,
  category,
  profile,
  placeRef,
  favored,
  createdAt,
  version,
});

/** What the form to register a store starts with. */
export type RegistrationFacts = Pick<
  IntakeFacts,
  "name" | "place" | "category" | "profile"
>;

const ownershipOf = (owner: OwnerActor): Ownership => ({
  identity: owner.identity,
  linkKey: StoreLink.forOwner(owner).key,
  photoKey: null,
});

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

  /** Whether users may report errors of the store. */
  isReportable: (store: Store): boolean => store.kind === "published",

  /** Whether the store waits for an admin. */
  isInReviewQueue: (store: Store): boolean => {
    if (store.kind === "draft")
      return isOneOf(QUEUED_STATUSES, store.status.kind);
    return (
      store.kind === "published" &&
      store.status.kind === "listed" &&
      store.status.review === QUEUED_REVIEW
    );
  },

  isHeldBy: (
    store: LiveStore,
    { identity }: OwnerActor,
  ): store is VerifiedStore =>
    store.kind === "published" &&
    store.ownership?.identity.provider === identity.provider &&
    store.ownership.identity.accountId === identity.accountId,

  /** Whether the store has a page and only lacks the word of this owner. */
  isClaimableBy: (
    store: LiveStore,
    owner: OwnerActor,
  ): store is PublishedStore =>
    store.kind === "published" &&
    store.links.some(({ key }) => key === StoreLink.forOwner(owner).key) &&
    (store.ownership === null || Store.isHeldBy(store, owner)),

  canManage: (store: LiveStore, manager: StoreManager): boolean =>
    manager.kind === "admin" || Store.isHeldBy(store, manager.owner),

  /** Whether an admin may reject the store or merge it into another one. */
  isAdminRemovable: (store: LiveStore): boolean =>
    store.kind === "draft" ||
    (store.ownership === null && store.status.kind !== "withdrawn"),

  savedStatus: (store: LiveStore): SavedStatus => {
    if (store.kind === "published") return store.status.kind;
    return store.status.kind === "rejected" ? "rejected" : "awaiting";
  },

  placeOf: (store: LiveStore): Place | null => {
    if (store.kind === "published") return store.place;
    return store.status.kind === "awaitingAddress" ? null : store.status.place;
  },

  /** Where the address is, when it is the one the store has. */
  locationFor: (store: LiveStore, address: Address): GeoPoint | null => {
    const place = Store.placeOf(store);
    return place?.address === address ? place.location : null;
  },

  applyFacts: <T extends LiveStore>(
    store: T,
    { name, place, category }: StoreFacts,
  ): T => {
    const named = { ...store, name, category };
    if (store.kind === "published") return { ...named, place };
    const status: DraftStatus =
      store.status.kind === "rejected"
        ? { kind: "rejected", place }
        : waitingWith(place);
    return { ...named, status };
  },

  register: (
    store: LiveStore,
    facts: StoreFacts | null,
    _admin: AdminActor,
  ): Result<PublishedStore, MissingFacts | NotRegistrable> => {
    if (store.kind !== "draft") return err({ kind: "NotRegistrable" });
    const filled = facts ? Store.applyFacts(store, facts) : store;
    const needed = { name: filled.name, place: Store.placeOf(filled) };
    return RegistrationPolicy.hasListingFacts(needed)
      ? ok({
          ...filled,
          ...needed,
          kind: "published",
          status: { kind: "listed", review: "settled" },
          ownership: null,
        })
      : err({ kind: "MissingFacts" });
  },

  reject: (
    store: LiveStore,
    _admin: AdminActor,
  ): Result<DraftStore, NotRejectable> => {
    if (!Store.isAdminRemovable(store) || store.status.kind === "rejected")
      return err({ kind: "NotRejectable" });
    return ok({
      ...baseOf(store),
      kind: "draft",
      name: store.name,
      status: { kind: "rejected", place: Store.placeOf(store) },
    });
  },

  markReviewed: (
    store: LiveStore,
    facts: StoreFacts | null,
  ): Result<PublishedStore, NotAwaitingReview> => {
    if (store.kind !== "published" || !Store.isInReviewQueue(store))
      return err({ kind: "NotAwaitingReview" });
    return ok({
      ...(facts ? Store.applyFacts(store, facts) : store),
      status: { kind: "listed", review: "settled" },
    });
  },

  editFacts: (
    store: LiveStore,
    facts: StoreFacts,
    manager: StoreManager,
  ): Result<LiveStore, Forbidden> =>
    Store.canManage(store, manager)
      ? ok(Store.applyFacts(store, facts))
      : err({ kind: "Forbidden" }),

  close: (
    store: LiveStore,
    manager: StoreManager,
  ): Result<PublishedStore, Forbidden | NotClosable> => {
    if (!Store.canManage(store, manager)) return err({ kind: "Forbidden" });
    return store.kind === "published" && store.status.kind === "listed"
      ? ok({ ...store, status: { kind: "closed" } })
      : err({ kind: "NotClosable" });
  },

  reopen: (
    store: LiveStore,
    manager: StoreManager,
  ): Result<PublishedStore, Forbidden | NotReopenable> => {
    if (!Store.canManage(store, manager)) return err({ kind: "Forbidden" });
    return store.kind === "published" && store.status.kind === "closed"
      ? ok({ ...store, status: { kind: "listed", review: "settled" } })
      : err({ kind: "NotReopenable" });
  },

  verify: (
    store: PublishedStore,
    owner: OwnerActor,
  ): Result<PublishedStore, NotClaimable> => {
    if (!Store.isClaimableBy(store, owner))
      return err({ kind: "NotClaimable" });
    if (store.ownership) return ok(store);
    return ok({
      ...store,
      status:
        store.status.kind === "listed"
          ? { kind: "listed", review: "settled" }
          : store.status,
      ownership: ownershipOf(owner),
    });
  },

  /** What the store has comes first, then what was found out for the owner. */
  registrationFacts: (
    store: DraftStore | null,
    base: IntakeFacts,
  ): RegistrationFacts => {
    if (!store) {
      const { name, place, category, profile } = base;
      return { name, place, category, profile };
    }
    return {
      name: store.name ?? base.name,
      place: Store.placeOf(store) ?? base.place,
      category: store.category === "other" ? base.category : store.category,
      profile: Store.combineSources(store, base).profile,
    };
  },

  /**
   * Registers a store and verifies it for its owner at once, without the
   * registration policy. `id` and `now` are for a store that is made here.
   */
  claim: (
    store: DraftStore | null,
    owner: OwnerActor,
    { id, now }: Readonly<{ id: StoreId; now: Instant }>,
    base: IntakeFacts,
    { name, place, category }: StoreFacts,
  ): PublishedStore => {
    const { links, placeRef, profile, favored } = store
      ? Store.combineSources(store, base)
      : base;
    return {
      id: store?.id ?? id,
      createdAt: store?.createdAt ?? now,
      version: store?.version ?? 0,
      links,
      placeRef,
      profile,
      favored,
      kind: "published",
      name,
      place,
      category,
      status: { kind: "listed", review: "settled" },
      ownership: ownershipOf(owner),
    };
  },

  withdraw: (
    store: LiveStore,
    owner: OwnerActor,
  ): Result<PublishedStore, Forbidden | NotWithdrawable> => {
    if (!Store.isHeldBy(store, owner)) return err({ kind: "Forbidden" });
    const { kind } = store.status;
    return kind === "withdrawn"
      ? err({ kind: "NotWithdrawable" })
      : ok({
          ...store,
          status: { kind: "withdrawn", wasClosed: kind === "closed" },
        });
  },

  /** Brings the store back as it was before `withdraw`. */
  restore: (
    store: LiveStore,
    owner: OwnerActor,
  ): Result<PublishedStore, Forbidden | NotWithdrawn> => {
    if (!Store.isHeldBy(store, owner)) return err({ kind: "Forbidden" });
    if (store.status.kind !== "withdrawn") return err({ kind: "NotWithdrawn" });
    return ok({
      ...store,
      status: store.status.wasClosed
        ? { kind: "closed" }
        : { kind: "listed", review: "settled" },
    });
  },

  /** `null` takes the photo off. */
  setPhoto: (
    store: LiveStore,
    owner: OwnerActor,
    photoKey: ImageKey | null,
  ): Result<PublishedStore, Forbidden> =>
    Store.isHeldBy(store, owner)
      ? ok({ ...store, ownership: { ...store.ownership, photoKey } })
      : err({ kind: "Forbidden" }),

  /** Gives the verification up, with the photo. The state stays. */
  release: (
    store: LiveStore,
    owner: OwnerActor,
  ): Result<PublishedStore, Forbidden> =>
    Store.isHeldBy(store, owner)
      ? ok({ ...store, ownership: null })
      : err({ kind: "Forbidden" }),

  /** Takes a wrong link off. The store may no longer be a favored one. */
  removeLink: (
    store: LiveStore,
    key: LinkKey,
    _admin: AdminActor,
  ): Result<LiveStore, NotRemovable> => {
    const removed = store.links.find((link) => link.key === key);
    const [first, ...rest] = store.links.filter((link) => link !== removed);
    const isOwners =
      store.kind === "published" && store.ownership?.linkKey === key;
    if (!removed || !first || isOwners) return err({ kind: "NotRemovable" });
    return ok({
      ...store,
      links: [first, ...rest],
      favored: store.favored && !RegistrationPolicy.favorable(removed),
    });
  },

  /** Takes off a verification that was wrong, with the photo of the owner. */
  revokeOwnership: (
    store: LiveStore,
    _admin: AdminActor,
  ): Result<PublishedStore, NotRevocable> =>
    store.kind === "published" && store.ownership
      ? ok({ ...store, ownership: null })
      : err({ kind: "NotRevocable" }),

  /** `source` is the duplicate, and `target` the store that stays. */
  mergeInto: (
    source: LiveStore,
    target: LiveStore,
  ): Result<
    Readonly<{ source: MergedStore; target: LiveStore }>,
    NotMergeable
  > =>
    source.id === target.id || !Store.isAdminRemovable(source)
      ? err({ kind: "NotMergeable" })
      : ok({
          source: {
            kind: "merged",
            id: source.id,
            mergedInto: target.id,
            version: source.version,
          },
          target: { ...target, ...Store.combineSources(target, source) },
        }),

  redirect: (merged: MergedStore, target: StoreId): MergedStore => ({
    ...merged,
    mergedInto: target,
  }),

  /**
   * Lists a store that awaits confirmation once it meets the registration
   * policy. Returns any other store as it is.
   */
  reconsider: (
    store: LiveStore,
    saverCount: number,
    origin: IntakeOrigin | null,
  ): LiveStore => {
    if (store.kind !== "draft" || store.status.kind !== "awaitingConfirmation")
      return store;
    const { name, favored } = store;
    const facts = { name, place: store.status.place };
    const decided = RegistrationPolicy.decide(
      { ...facts, favored },
      saverCount,
      origin,
    );
    return decided === "listed" && RegistrationPolicy.hasListingFacts(facts)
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
    const savers = RegistrationPolicy.saversAtCreation(origin);
    return Store.reconsider(draft, savers, origin);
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
    place: { address, location },
    ownership,
  }: PublishedStore): PreviewContent => {
    const photoKey = ownership?.photoKey ?? null;
    const shown = [
      name,
      category,
      address,
      location.lat,
      location.lng,
      photoKey,
    ];
    return {
      storeId: id,
      revision: createHash("sha256")
        .update(JSON.stringify(shown))
        .digest("base64url"),
      name,
      category,
      address,
      location,
      photoKey,
    };
  },
};
