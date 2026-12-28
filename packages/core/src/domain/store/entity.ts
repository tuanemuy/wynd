import { createHash } from "node:crypto";
import type { OwnerIdentity } from "@repo/core/domain/shared/actor";
import type { StoreId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import type {
  Category,
  ImageKey,
  LinkKey,
  Place,
  PlaceRef,
  PreviewContent,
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

/** The states of the stores that the nearby screen and the name search show. */
export const EXPLORABLE_STATUSES = [
  "listed",
] as const satisfies readonly PublishedStore["status"]["kind"][];

const isOneOf = <T extends string>(
  values: readonly T[],
  value: string,
): value is T => (values as readonly string[]).includes(value);

export type PublicStore = PublishedStore &
  Readonly<{ status: { kind: "listed" | "closed" } }>;

export const Store = {
  isExplorable: (store: Store): boolean =>
    store.kind === "published" &&
    isOneOf(EXPLORABLE_STATUSES, store.status.kind),

  /** Whether everyone may see the page of the store. */
  isPublic: (store: Store): store is PublicStore =>
    store.kind === "published" &&
    (store.status.kind === "listed" || store.status.kind === "closed"),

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
