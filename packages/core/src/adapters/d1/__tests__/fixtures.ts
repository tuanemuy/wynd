import { env } from "cloudflare:test";
import type {
  LoginLink,
  Member,
  UsedLoginLink,
  User,
} from "@repo/core/domain/account/entity";
import { Email, type TokenHash } from "@repo/core/domain/account/valueObject";
import type { Save, Visit } from "@repo/core/domain/bookmark/entity";
import { Memo, VisitId } from "@repo/core/domain/bookmark/valueObject";
import type { Report } from "@repo/core/domain/report/entity";
import type { OwnerIdentity } from "@repo/core/domain/shared/actor";
import { Circle, GeoBounds, GeoPoint } from "@repo/core/domain/shared/geo";
import {
  ReportId,
  StoreId,
  SurveyId,
  UserId,
} from "@repo/core/domain/shared/id";
import type {
  DraftStatus,
  DraftStore,
  MergedStore,
  Ownership,
  Publication,
  PublishedStore,
  Store,
} from "@repo/core/domain/store/entity";
import {
  Address,
  type ImageKey,
  type LinkKey,
  type Place,
  type PlaceRef,
  type StoreLink,
  StoreName,
} from "@repo/core/domain/store/valueObject";
import type { Survey } from "@repo/core/domain/survey/entity";
import type { Result } from "@repo/core/lib/result";
import { createD1Repositories, createD1UnitsOfWork } from "../persistence";

export const repositories = createD1Repositories(env.DB);
export const unitsOfWork = createD1UnitsOfWork(env.DB);

export const OK = { ok: true, value: undefined };
export const failure = (kind: string, details = {}) => ({
  ok: false,
  error: { kind, ...details },
});

export function unwrap<T>(result: Result<T, unknown>): NonNullable<T> {
  if (!result.ok || result.value === null || result.value === undefined) {
    throw new Error(`Expected a value: ${JSON.stringify(result)}`);
  }
  return result.value;
}

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const storeId = (n: number) => StoreId.create(uuid(n));
export const userId = (n: number) => UserId.create(uuid(n));
export const reportId = (n: number) => ReportId.create(uuid(n));
export const surveyId = (n: number) => SurveyId.create(uuid(n));

/** `at("10:05")` on a fixed day. */
export const at = (time: string) => new Date(`2026-01-01T${time}:00.000Z`);

export const guest = (n: number, createdAt = at("10:00")): User => ({
  kind: "guest",
  id: userId(n),
  createdAt,
});

export const email = (raw: string) => unwrap(Email.parse(raw));

export const member = (
  n: number,
  address: string,
  overrides: Partial<Pick<Member, "role" | "createdAt">> = {},
): User => ({
  kind: "member",
  id: userId(n),
  email: email(address),
  role: "member",
  createdAt: at("10:00"),
  ...overrides,
});

export const tokenHash = (raw: string) => raw as TokenHash;

export const loginLink = (hash: string): LoginLink => ({
  tokenHash: tokenHash(hash),
  email: email("a@example.com"),
  requestedAt: at("10:00"),
  expiresAt: at("10:15"),
  status: { kind: "pending" },
});

export const used = (link: LoginLink, time: string): UsedLoginLink => ({
  ...link,
  status: { kind: "used", usedAt: at(time) },
});

export const linkKey = (raw: string) => raw as LinkKey;
export const imageKey = (raw: string) => raw as ImageKey;
export const placeRef = (raw: string) => raw as PlaceRef;

export const instagram = (handle: string): StoreLink => ({
  kind: "instagram",
  url: `https://instagram.com/${handle}`,
  handle,
  key: linkKey(`instagram:${handle}`),
});

export const website = (host: string): StoreLink => ({
  kind: "website",
  url: `https://${host}`,
  handle: null,
  key: linkKey(`website:${host}`),
});

export const storeName = (raw: string) => unwrap(StoreName.parse(raw));

export const point = (lat: number, lng: number) =>
  unwrap(GeoPoint.create({ lat, lng }));

export const bounds = (
  south: number,
  west: number,
  north: number,
  east: number,
) => unwrap(GeoBounds.create({ south, west, north, east }));

export const place = (
  lat = 35.664,
  lng = 139.699,
  address = "東京都渋谷区1-2-3",
): Place => ({
  address: unwrap(Address.parse(address)),
  location: point(lat, lng),
});

const storeBase = (n: number) => ({
  id: storeId(n),
  links: [instagram(`store${n}`)] as const,
  category: "other" as const,
  profile: null,
  placeRef: null,
  favored: false,
  createdAt: at("10:00"),
  version: 1,
});

export const LISTED: Publication = {
  status: { kind: "listed", review: "settled" },
  ownership: null,
};
export const AWAITING_REVIEW: Publication = {
  status: { kind: "listed", review: "awaitingReview" },
  ownership: null,
};

export const publishedStore = (
  n: number,
  name = "Luna",
  overrides: Partial<ReturnType<typeof storeBase>> | object = {},
  publication: Publication = LISTED,
): PublishedStore => ({
  ...storeBase(n),
  kind: "published",
  name: storeName(name),
  place: place(),
  ...overrides,
  ...publication,
});

export const draftStore = (
  n: number,
  status: DraftStatus = { kind: "awaitingConfirmation", place: place() },
  overrides: Partial<DraftStore> = {},
): DraftStore => ({
  ...storeBase(n),
  kind: "draft",
  name: storeName("Luna"),
  status,
  ...overrides,
});

export const CLOSED: Publication = {
  status: { kind: "closed" },
  ownership: null,
};
export const WITHDRAWN: Publication = {
  status: { kind: "withdrawn", wasClosed: false },
  ownership: null,
};

export const mergedStore = (n: number, into: number): MergedStore => ({
  kind: "merged",
  id: storeId(n),
  mergedInto: storeId(into),
  version: 1,
});

export const I1: OwnerIdentity = { provider: "instagram", accountId: "111" };

export const ownership = (
  handle: string,
  identity = I1,
  photoKey: ImageKey | null = null,
): Ownership => ({ identity, linkKey: instagram(handle).key, photoKey });

export const visit = (id: string, time: string): Visit => ({
  id: VisitId.create(id),
  visitedAt: at(time),
});

export const memo = (raw: string) => unwrap(Memo.parse(raw));

export const save = (
  user: number,
  store: number,
  overrides: Partial<Save> = {},
): Save => ({
  userId: userId(user),
  storeId: storeId(store),
  savedAt: at("10:00"),
  visits: [],
  memo: null,
  ...overrides,
});

export const report = (
  n: number,
  store: number,
  overrides: Partial<Report> = {},
): Report => ({
  id: reportId(n),
  storeId: storeId(store),
  kind: "closed",
  createdAt: at("10:00"),
  status: { kind: "open" },
  version: 1,
  ...overrides,
});

export const survey = (n: number, overrides: Partial<Survey> = {}): Survey => ({
  id: surveyId(n),
  area: unwrap(
    Circle.create({
      center: point(35.68, 139.76),
      radiusMeters: 1000,
    }),
  ),
  startedAt: at("10:00"),
  status: { kind: "running", pageToken: null },
  version: 1,
  ...overrides,
});

export async function addStore<T extends Store>(store: T): Promise<T> {
  unwrap(await repositories.stores.save(store, null));
  return store;
}

/** Adds the users 1 to 3 and the stores 1 to 3 that saves refer to. */
export async function seedUsersAndStores(): Promise<void> {
  for (const n of [1, 2, 3]) {
    unwrapVoid(await repositories.users.insert(guest(n)));
    unwrap(await repositories.stores.save(publishedStore(n), null));
  }
}

export function unwrapVoid(result: Result<void, unknown>): void {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
}

export const ERROR = new Error("thrown by work");

/** Runs both at once and tells which succeeded. */
export async function race<T, E>(
  first: Promise<Result<T, E>>,
  second: Promise<Result<T, E>>,
) {
  const results = await Promise.all([first, second]);
  const winner = results.findIndex((result) => result.ok);
  return { winner, loser: 1 - winner, results };
}
