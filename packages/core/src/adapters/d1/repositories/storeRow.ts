import { GeoPoint } from "@repo/core/domain/shared/geo";
import { StoreId } from "@repo/core/domain/shared/id";
import type {
  DraftStatus,
  LiveStore,
  Ownership,
  Publication,
  Store,
} from "@repo/core/domain/store/entity";
import {
  Address,
  type ImageKey,
  type LinkKey,
  type Place,
  type PlaceRef,
  SOCIAL_LINK_KINDS,
  type StoreLink,
  StoreName,
  type StoreProfile,
} from "@repo/core/domain/store/valueObject";
import { z } from "zod";
import type { stores } from "../schema";
import { present, rehydrate, valid } from "./rehydrate";

export type StoreRow = typeof stores.$inferSelect;

const linkKey = z
  .string()
  .min(1)
  .transform((key) => key as LinkKey);

const linkSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.enum(SOCIAL_LINK_KINDS),
    url: z.string(),
    handle: z.string(),
    key: linkKey,
  }),
  z.object({
    kind: z.literal("website"),
    url: z.string(),
    handle: z.null(),
    key: linkKey,
  }),
]);

const linksSchema = z.tuple([linkSchema], linkSchema);

const EMPTY_ROW = {
  status: null,
  review: null,
  wasClosed: null,
  name: null,
  address: null,
  lat: null,
  lng: null,
  category: null,
  links: null,
  iconKey: null,
  bio: null,
  placeRef: null,
  favored: null,
  ownerProvider: null,
  ownerAccountId: null,
  ownerLinkKey: null,
  photoKey: null,
  createdAt: null,
  mergedInto: null,
} satisfies Partial<StoreRow>;

function placeOf(store: LiveStore): Place | null {
  if (store.kind === "published") return store.place;
  return store.status.kind === "awaitingAddress" ? null : store.status.place;
}

function publicationToRow({ status, ownership }: Publication) {
  return {
    status: status.kind,
    review: status.kind === "listed" ? status.review : null,
    wasClosed: status.kind === "withdrawn" ? status.wasClosed : null,
    ownerProvider: ownership?.identity.provider ?? null,
    ownerAccountId: ownership?.identity.accountId ?? null,
    ownerLinkKey: ownership?.linkKey ?? null,
    photoKey: ownership?.photoKey ?? null,
  };
}

export function toStoreRow(store: Store): StoreRow {
  const { id, kind, version } = store;
  if (store.kind === "merged") {
    return { ...EMPTY_ROW, id, kind, version, mergedInto: store.mergedInto };
  }
  const place = placeOf(store);
  return {
    ...EMPTY_ROW,
    id,
    kind,
    version,
    name: store.name,
    address: place?.address ?? null,
    lat: place?.location.lat ?? null,
    lng: place?.location.lng ?? null,
    category: store.category,
    links: store.links,
    iconKey: store.profile?.iconKey ?? null,
    bio: store.profile?.bio ?? null,
    placeRef: store.placeRef,
    favored: store.favored,
    createdAt: store.createdAt,
    ...(store.kind === "published"
      ? publicationToRow(store)
      : { status: store.status.kind }),
  };
}

function toPlace(row: StoreRow): Place | null {
  if (row.address === null) return null;
  return {
    address: valid(Address.parse(row.address)),
    location: valid(
      GeoPoint.create({ lat: present(row.lat), lng: present(row.lng) }),
    ),
  };
}

function toProfile({ iconKey, bio }: StoreRow): StoreProfile | null {
  if (iconKey !== null) return { iconKey: iconKey as ImageKey, bio };
  return bio === null ? null : { iconKey, bio };
}

function toOwnership(row: StoreRow): Ownership | null {
  if (row.ownerProvider === null) return null;
  return {
    identity: {
      provider: row.ownerProvider,
      accountId: present(row.ownerAccountId),
    },
    linkKey: linkKey.parse(row.ownerLinkKey),
    photoKey: row.photoKey as ImageKey | null,
  };
}

function toDraftStatus(row: StoreRow): DraftStatus {
  switch (row.status) {
    case "awaitingConfirmation":
      return { kind: row.status, place: present(toPlace(row)) };
    case "awaitingAddress":
      return { kind: row.status };
    case "rejected":
      return { kind: row.status, place: toPlace(row) };
    default:
      throw new Error(`A draft store cannot be ${row.status}`);
  }
}

function toPublication(row: StoreRow): Publication {
  const ownership = toOwnership(row);
  switch (row.status) {
    case "listed":
      if (row.review === "settled") {
        return { status: { kind: row.status, review: row.review }, ownership };
      }
      if (ownership)
        throw new Error("An unreviewed store cannot have an owner");
      return {
        status: { kind: row.status, review: present(row.review) },
        ownership,
      };
    case "closed":
      return { status: { kind: row.status }, ownership };
    case "withdrawn":
      return {
        status: { kind: row.status, wasClosed: present(row.wasClosed) },
        ownership,
      };
    default:
      throw new Error(`A published store cannot be ${row.status}`);
  }
}

export function toStore(row: StoreRow): Store {
  return rehydrate(`store ${row.id}`, () => {
    const id = StoreId.create(row.id);
    if (row.kind === "merged") {
      return {
        kind: row.kind,
        id,
        mergedInto: StoreId.create(present(row.mergedInto)),
        version: row.version,
      };
    }
    const base = {
      id,
      links: linksSchema.parse(row.links) satisfies StoreLink[],
      category: present(row.category),
      profile: toProfile(row),
      placeRef: row.placeRef as PlaceRef | null,
      favored: present(row.favored),
      createdAt: present(row.createdAt),
      version: row.version,
    };
    const name = row.name === null ? null : valid(StoreName.parse(row.name));
    return row.kind === "draft"
      ? { kind: row.kind, ...base, name, status: toDraftStatus(row) }
      : {
          kind: row.kind,
          ...base,
          name: present(name),
          place: present(toPlace(row)),
          ...toPublication(row),
        };
  });
}
