import { REPORT_KINDS, REPORT_STATUSES } from "@repo/core/domain/report/entity";
import type { OwnerProvider } from "@repo/core/domain/shared/actor";
import { LOCATION_KINDS } from "@repo/core/domain/store/ports/placeDirectory";
import { CATEGORIES } from "@repo/core/domain/store/valueObject";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { latStrip } from "./distance";

// An aggregate is one row, so that one statement reads all of it. Lists inside
// it are JSON. A side table exists only for uniqueness or for a search.
//
// Foreign keys do not cascade: a scope would not see the rows a cascade deletes.

const instant = (name: string) => integer(name, { mode: "timestamp_ms" });
const flag = (name: string) => integer(name, { mode: "boolean" });

/**
 * Stays empty: a batch rolls itself back by inserting NULL here. In `holds` when
 * a value the scope relies on has changed, in `keeps` when the scope threw.
 */
export const uowGuard = sqliteTable("_uow_guard", {
  holds: integer("holds").notNull(),
  keeps: integer("keeps").notNull(),
});

/** `email` and `role` are both `null` for a guest. */
export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").unique(),
    role: text("role", { enum: ["member", "admin"] }),
    createdAt: instant("created_at").notNull(),
  },
  // Operators change `role` with SQL.
  (table) => [
    check(
      "users_role",
      sql`(${table.email} IS NULL AND ${table.role} IS NULL) OR (${table.email} IS NOT NULL AND ${table.role} IS NOT NULL AND ${table.role} IN ('member', 'admin'))`,
    ),
  ],
);

export const userSessions = sqliteTable(
  "user_sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: instant("created_at").notNull(),
  },
  (table) => [index("user_sessions_user").on(table.userId)],
);

export const loginLinks = sqliteTable("login_links", {
  tokenHash: text("token_hash").primaryKey(),
  email: text("email").notNull(),
  requestedAt: instant("requested_at").notNull(),
  expiresAt: instant("expires_at").notNull(),
  usedAt: instant("used_at"),
});

export const ownerSessions = sqliteTable("owner_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  provider: text("provider").$type<OwnerProvider>().notNull(),
  accountId: text("account_id").notNull(),
  handle: text("handle").notNull(),
  createdAt: instant("created_at").notNull(),
  expiresAt: instant("expires_at").notNull(),
});

/**
 * Holds every form of `Store`. The columns a form does not have are `null`, and
 * a merged store has only `id`, `kind`, `merged_into` and `version`.
 */
export const stores = sqliteTable(
  "stores",
  {
    id: text("id").primaryKey(),
    kind: text("kind", { enum: ["draft", "published", "merged"] }).notNull(),
    status: text("status", {
      enum: [
        "awaitingConfirmation",
        "awaitingAddress",
        "rejected",
        "listed",
        "closed",
        "withdrawn",
      ],
    }),
    review: text("review", { enum: ["awaitingReview", "settled"] }),
    wasClosed: flag("was_closed"),
    name: text("name"),
    /** `name` in the form of `toSearchText`. */
    searchName: text("search_name"),
    address: text("address"),
    lat: real("lat"),
    lng: real("lng"),
    category: text("category", { enum: CATEGORIES }),
    links: text("links", { mode: "json" }),
    iconKey: text("icon_key"),
    bio: text("bio"),
    placeRef: text("place_ref"),
    favored: flag("favored"),
    ownerProvider: text("owner_provider", { enum: ["instagram"] }),
    ownerAccountId: text("owner_account_id"),
    ownerLinkKey: text("owner_link_key"),
    photoKey: text("photo_key"),
    createdAt: instant("created_at"),
    mergedInto: text("merged_into"),
    version: integer("version").notNull(),
  },
  (table) => [
    uniqueIndex("stores_owner").on(table.ownerProvider, table.ownerAccountId),
    index("stores_status_lat").on(table.status, table.lat),
    index("stores_review").on(table.review),
    index("stores_place_ref").on(table.placeRef),
    index("stores_merged_into").on(table.mergedInto),
    index("stores_icon").on(table.iconKey),
    index("stores_photo").on(table.photoKey),
  ],
);

export const storeLinks = sqliteTable(
  "store_links",
  {
    key: text("key").primaryKey(),
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
  },
  (table) => [index("store_links_store").on(table.storeId)],
);

export const saves = sqliteTable(
  "saves",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    savedAt: instant("saved_at").notNull(),
    visits: text("visits", { mode: "json" }).notNull(),
    memo: text("memo"),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.storeId] }),
    index("saves_store").on(table.storeId),
  ],
);

export const reports = sqliteTable(
  "reports",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    kind: text("kind", { enum: REPORT_KINDS }).notNull(),
    status: text("status", { enum: REPORT_STATUSES }).notNull(),
    createdAt: instant("created_at").notNull(),
    version: integer("version").notNull(),
  },
  (table) => [
    index("reports_store").on(table.storeId),
    index("reports_status").on(table.status, table.createdAt, table.id),
  ],
);

/** The data of `PlaceDirectory`, replaced as a whole by `locationData.ts`. */
export const locations = sqliteTable("locations", {
  id: integer("id").primaryKey(),
  kind: text("kind", { enum: LOCATION_KINDS }).notNull(),
  label: text("label").notNull(),
  // The defaults are for rows from before these columns.
  area: text("area").notNull().default(""),
  radiusMeters: integer("radius_meters").notNull().default(1000),
  // All in the form of `toLocationText`. Empty where unknown.
  searchLabel: text("search_label").notNull(),
  searchReading: text("search_reading").notNull(),
  /** A line for each way to write it. See `locationData.ts`. */
  searchArea: text("search_area").notNull().default(""),
  /** Written as in an address. See `addressesOf` in `locationData.ts`. */
  searchAddress: text("search_address").notNull().default(""),
  searchAreaReading: text("search_area_reading").notNull().default(""),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
});

/** The data of `PlaceDirectory.lookup`, replaced as a whole by `placeData.ts`. */
export const places = sqliteTable(
  "places",
  {
    /** The id in the source of the data. */
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    // In the forms of `placeText.ts`.
    nameKey: text("name_key").notNull(),
    address: text("address").notNull(),
    addressKey: text("address_key").notNull(),
    lat: real("lat").notNull(),
    lng: real("lng").notNull(),
    /** The kind of the place, in the words of the source. */
    type: text("type"),
    links: text("links", { mode: "json" }).notNull(),
  },
  (table) => [
    index("places_name").on(table.nameKey),
    index("places_address").on(table.addressKey),
    index("places_lat").on(table.lat, table.id),
  ],
);

/** The data of `geocode` and `addressNear` of `PlaceDirectory`, replaced as a whole by `addressData.ts`. */
export const addresses = sqliteTable(
  "addresses",
  {
    id: integer("id").primaryKey(),
    address: text("address").notNull(),
    /** In the form of `placeText.ts`. */
    addressKey: text("address_key").notNull(),
    lat: real("lat").notNull(),
    lng: real("lng").notNull(),
  },
  (table) => [
    index("addresses_key").on(table.addressKey),
    index("addresses_near").on(latStrip(table), table.lng),
  ],
);

/** `page_token` is set only while the survey is running. */
export const surveys = sqliteTable("surveys", {
  id: text("id").primaryKey(),
  centerLat: real("center_lat").notNull(),
  centerLng: real("center_lng").notNull(),
  radiusMeters: integer("radius_meters").notNull(),
  startedAt: instant("started_at").notNull(),
  status: text("status", {
    enum: ["running", "completed", "cancelled", "failed"],
  }).notNull(),
  pageToken: text("page_token"),
  version: integer("version").notNull(),
});
