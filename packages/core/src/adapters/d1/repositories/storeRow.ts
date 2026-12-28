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
  StoreProfile,
} from "@repo/core/domain/store/valueObject";
import { toSearchText } from "@repo/core/lib/searchText";
import { z } from "zod";
import type { stores } from "../schema";
import {
  check,
  checkUnique,
  present,
  rehydrate,
  valid,
  validVersion,
} from "./rehydrate";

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
  searchName: null,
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
    searchName: store.name === null ? null : toSearchText(store.name),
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
  const profile = StoreProfile.create({
    iconKey: iconKey as ImageKey | null,
    bio,
  });
  if (!profile.ok) throw new Error("The bio is too long");
  return profile.value;
}

function toLinks(row: StoreRow): z.output<typeof linksSchema> {
  const links = linksSchema.parse(row.links);
  checkUnique(
    links.map((link) => link.key),
    "The links repeat a key",
  );
  for (const { kind, handle, key } of links) {
    check(
      handle === null || key === `${kind}:${handle}`,
      "The key of a link is not that of its account",
    );
  }
  return links;
}

function toOwnership(
  row: StoreRow,
  links: readonly StoreLink[],
): Ownership | null {
  if (row.ownerProvider === null) return null;
  const link = links.find(
    ({ kind, key }) => kind === row.ownerProvider && key === row.ownerLinkKey,
  );
  if (!link) throw new Error("The store does not have the link of its owner");
  if (!row.ownerAccountId) throw new Error("The account of the owner is empty");
  return {
    identity: { provider: row.ownerProvider, accountId: row.ownerAccountId },
    linkKey: link.key,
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

function toPublication(
  row: StoreRow,
  links: readonly StoreLink[],
): Publication {
  const ownership = toOwnership(row, links);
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
  return rehydrate(`store ${row.id}`, row, () => buildStore(row), toStoreRow);
}

function buildStore(row: StoreRow): Store {
  const id = StoreId.create(row.id);
  const version = validVersion(row.version);
  if (row.kind === "merged") {
    const mergedInto = StoreId.create(present(row.mergedInto));
    check(mergedInto !== id, "The store is merged into itself");
    return { kind: row.kind, id, mergedInto, version };
  }
  check(row.placeRef !== "", "The place reference is empty");
  const links = toLinks(row);
  const base = {
    id,
    links,
    category: present(row.category),
    profile: toProfile(row),
    placeRef: row.placeRef as PlaceRef | null,
    favored: present(row.favored),
    createdAt: present(row.createdAt),
    version,
  };
  const name = row.name === null ? null : valid(StoreName.parse(row.name));
  return row.kind === "draft"
    ? { kind: row.kind, ...base, name, status: toDraftStatus(row) }
    : {
        kind: row.kind,
        ...base,
        name: present(name),
        place: present(toPlace(row)),
        ...toPublication(row, links),
      };
}
