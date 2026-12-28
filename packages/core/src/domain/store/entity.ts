import type { OwnerIdentity } from "@repo/core/domain/shared/actor";
import type { StoreId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import type {
  Category,
  ImageKey,
  LinkKey,
  Place,
  PlaceRef,
  StoreLink,
  StoreName,
  StoreProfile,
} from "./valueObject";

type StoreBase = Readonly<{
  id: StoreId;
  /** Keys do not repeat. The first is the link the store was created from. */
  links: readonly [StoreLink, ...StoreLink[]];
  category: Category;
  profile: StoreProfile | null;
  placeRef: PlaceRef | null;
  /** Known to hold a link of an account the registration policy favors. */
  favored: boolean;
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
