import { GeoPoint } from "@repo/core/domain/shared/geo";
import { StoreId } from "@repo/core/domain/shared/id";
import type {
  DraftStore,
  Ownership,
  PublishedStore,
  Store,
} from "@repo/core/domain/store/entity";
import {
  Address,
  type Category,
  type ImageKey,
  type LinkKey,
  type Place,
  type StoreLink,
  StoreName,
  StoreProfile,
} from "@repo/core/domain/store/valueObject";
import type { Result } from "@repo/core/lib/result";

// Every store here is made up.

const CREATED_AT = new Date("2026-01-01T00:00:00.000Z");
const METERS_PER_DEGREE = 111_195;

function unwrap<T>(result: Result<T, unknown>): NonNullable<T> {
  if (!result.ok || result.value === null || result.value === undefined) {
    throw new Error(`Invalid seed value: ${JSON.stringify(result)}`);
  }
  return result.value;
}

type Center = Readonly<{ lat: number; lng: number }>;

/** Stores of every kind, around this point. */
export const TOWN: Center = { lat: 35.0089, lng: 135.7663 };
/** The same stores as the first of `TOWN`, without photos. */
export const TOWN_WITHOUT_PHOTOS: Center = { lat: 34.7024, lng: 135.4959 };
/** More stores than the nearby screen shows. */
export const CROWDED_TOWN: Center = { lat: 35.6595, lng: 139.7005 };

/** The stores that wait for an admin, and some of every other state. */
export const HARBOR: Center = { lat: 34.6901, lng: 135.1955 };

const placeNear = (
  { lat, lng }: Center,
  meters: number,
  bearing: number,
  address: string,
): Place => {
  const radians = (bearing * Math.PI) / 180;
  const degrees = meters / METERS_PER_DEGREE;
  return {
    address: unwrap(Address.parse(address)),
    location: unwrap(
      GeoPoint.create({
        lat: lat + degrees * Math.cos(radians),
        lng:
          lng + (degrees * Math.sin(radians)) / Math.cos((lat * Math.PI) / 180),
      }),
    ),
  };
};

const social = (
  kind: Exclude<StoreLink["kind"], "website">,
  url: string,
  handle: string,
): StoreLink => ({
  kind,
  url,
  handle,
  key: `${kind}:${handle}` as LinkKey,
});
const instagram = (handle: string) =>
  social("instagram", `https://instagram.com/${handle}`, handle);
const website = (host: string): StoreLink => ({
  kind: "website",
  url: `https://${host}`,
  handle: null,
  key: `website:${host}` as LinkKey,
});

/** The images that `index.mjs` stores. */
type SeedImage =
  | "seed-mizune"
  | "seed-letters"
  | "seed-records"
  | "seed-closed"
  | "seed-icon";
const imageKey = (key: SeedImage) => key as ImageKey;

const ownedBy = (id: string, link: StoreLink, photo: SeedImage | null) =>
  ({
    identity: { provider: "instagram", accountId: `seed-${id}` },
    linkKey: link.key,
    photoKey: photo && imageKey(photo),
  }) as Ownership;

type Details = Readonly<{
  id: string;
  name: string;
  category: Category;
  place: Place;
  links?: readonly StoreLink[];
  icon?: SeedImage;
  bio?: string;
  /** Verifies the store as well. */
  photo?: SeedImage;
  status?: "closed" | "withdrawn";
}>;

function published({
  id,
  name,
  category,
  place,
  links = [],
  icon,
  bio,
  photo,
  status,
}: Details): PublishedStore {
  const first = instagram(`${id}.example`);
  const profile = StoreProfile.create({
    iconKey: icon ? imageKey(icon) : null,
    bio: bio ?? null,
  });
  if (!profile.ok) throw new Error(`Invalid bio of the seed store ${id}`);
  return {
    kind: "published",
    id: StoreId.create(`seed-${id}`),
    name: unwrap(StoreName.parse(name)),
    category,
    place,
    placeRef: null,
    links: [first, ...links],
    profile: profile.value,
    favored: false,
    createdAt: CREATED_AT,
    version: 0,
    status:
      status === "closed"
        ? { kind: "closed" }
        : status === "withdrawn"
          ? { kind: "withdrawn", wasClosed: false }
          : { kind: "listed", review: "settled" },
    ownership: photo ? ownedBy(id, first, photo) : null,
  };
}

const MIZUNE_BIO =
  "高瀬川沿いの小さな喫茶店です。\nネルドリップの珈琲と季節のケーキをどうぞ。";

const town: readonly Store[] = [
  published({
    id: "mizune",
    name: "喫茶 水音",
    category: "cafe",
    place: placeNear(TOWN, 280, 80, "京都府京都市中京区木屋町通三条下る"),
    links: [website("mizune.example")],
    bio: MIZUNE_BIO,
    photo: "seed-mizune",
  }),
  published({
    id: "letters",
    name: "紙と活字",
    category: "shopping",
    place: placeNear(TOWN, 350, 250, "京都府京都市中京区寺町通二条上る12"),
    photo: "seed-letters",
  }),
  published({
    id: "records",
    name: "六角レコード",
    category: "shopping",
    place: placeNear(TOWN, 380, 170, "京都府京都市中京区六角通3-4"),
    links: [
      social(
        "threads",
        "https://threads.net/@records.example",
        "records.example",
      ),
      social(
        "facebook",
        "https://facebook.com/records.example",
        "records.example",
      ),
      social("x", "https://x.com/records_example", "records_example"),
      social(
        "tiktok",
        "https://tiktok.com/@records.example",
        "records.example",
      ),
      social(
        "youtube",
        "https://youtube.com/@records.example",
        "records.example",
      ),
      website("records.example"),
    ],
    icon: "seed-icon",
    photo: "seed-records",
  }),
  published({
    id: "takase",
    name: "立ち飲み たかせ",
    category: "bar",
    place: placeNear(TOWN, 520, 130, "京都府京都市中京区木屋町通四条上る5"),
    icon: "seed-icon",
    bio: "夕方から開けています。",
  }),
  published({
    id: "long-name",
    name: "鴨川のほとりで季節の野菜と発酵のごはんをゆっくり食べられる小さな食堂 みなも",
    category: "food",
    place: placeNear(
      TOWN,
      990,
      0,
      "京都府京都市上京区河原町通丸太町上る出水町1-2-3 みなもビル1階",
    ),
  }),
  published({
    id: "closed",
    name: "洋菓子 こだま",
    category: "cafe",
    place: placeNear(TOWN, 200, 300, "京都府京都市中京区御幸町通三条上る8"),
    links: [website("kodama.example")],
    photo: "seed-closed",
    status: "closed",
  }),
  published({
    id: "withdrawn",
    name: "掲載をやめた店",
    category: "other",
    place: placeNear(TOWN, 100, 10, "京都府京都市中京区1-1"),
    status: "withdrawn",
  }),
  {
    kind: "draft",
    id: StoreId.create("seed-draft"),
    name: unwrap(StoreName.parse("確認待ちの店")),
    category: "food",
    placeRef: null,
    links: [instagram("draft.example")],
    profile: null,
    favored: false,
    createdAt: CREATED_AT,
    version: 0,
    status: {
      kind: "awaitingConfirmation",
      place: placeNear(TOWN, 120, 200, "京都府京都市中京区2-2"),
    },
  },
  published({
    id: "tsugumi",
    name: "菓子室 つぐみ",
    category: "cafe",
    place: placeNear(TOWN, 300, 320, "京都府京都市中京区御幸町通三条上る"),
    status: "withdrawn",
  }),
  {
    kind: "draft",
    id: StoreId.create("seed-atelier"),
    name: null,
    category: "other",
    placeRef: null,
    links: [website("atelier.example.jp")],
    profile: null,
    favored: false,
    createdAt: CREATED_AT,
    version: 0,
    status: { kind: "rejected", place: null },
  },
  {
    kind: "merged",
    id: StoreId.create("seed-merged"),
    mergedInto: StoreId.create("seed-mizune"),
    version: 0,
  },
];

const townWithoutPhotos: readonly Store[] = [
  published({
    id: "plain-mizune",
    name: "喫茶 水音",
    category: "cafe",
    place: placeNear(
      TOWN_WITHOUT_PHOTOS,
      280,
      80,
      "大阪府大阪市北区木屋町三条",
    ),
    links: [website("plain-mizune.example")],
    icon: "seed-icon",
    bio: MIZUNE_BIO,
  }),
  published({
    id: "plain-letters",
    name: "紙と活字",
    category: "shopping",
    place: placeNear(TOWN_WITHOUT_PHOTOS, 350, 250, "大阪府大阪市北区寺町通"),
  }),
  published({
    id: "plain-records",
    name: "六角レコード",
    category: "shopping",
    place: placeNear(TOWN_WITHOUT_PHOTOS, 380, 170, "大阪府大阪市北区六角通"),
  }),
];

const CATEGORY_CYCLE: readonly Category[] = [
  "food",
  "cafe",
  "bar",
  "shopping",
  "beauty",
  "experience",
  "stay",
  "other",
];

const crowdedTown = Array.from({ length: 310 }, (_, i) => {
  const number = i + 1;
  const category = CATEGORY_CYCLE[i % CATEGORY_CYCLE.length] ?? "other";
  return published({
    id: `crowded-${number}`,
    name: `見本の店 ${number}`,
    category,
    place: placeNear(
      CROWDED_TOWN,
      40 + number * 3,
      number * 137.5,
      `東京都渋谷区見本町${number}-1`,
    ),
  });
});

const draft = ({
  id,
  name,
  category,
  status,
  links,
}: Pick<DraftStore, "category" | "status" | "links"> &
  Readonly<{ id: string; name: string | null }>): DraftStore => ({
  kind: "draft",
  id: StoreId.create(`seed-${id}`),
  name: name === null ? null : unwrap(StoreName.parse(name)),
  category,
  placeRef: null,
  links,
  profile: null,
  favored: false,
  createdAt: CREATED_AT,
  version: 0,
  status,
});

const inHarbor = (meters: number, bearing: number, address: string) =>
  placeNear(HARBOR, meters, bearing, `兵庫県神戸市中央区${address}`);

/** What an admin has to do with, in every state. */
const harbor: readonly Store[] = [
  draft({
    id: "iroha",
    name: "菓子工房 いろは",
    category: "cafe",
    links: [instagram("iroha.example"), website("iroha.example")],
    status: {
      kind: "awaitingConfirmation",
      place: inHarbor(100, 0, "御幸町通三条上る"),
    },
  }),
  draft({
    id: "kasumi",
    name: "活版舎 かすみ",
    category: "shopping",
    links: [instagram("kasumi.example")],
    status: { kind: "awaitingAddress" },
  }),
  draft({
    id: "nameless",
    name: null,
    category: "other",
    links: [instagram("nameless.example")],
    status: { kind: "awaitingAddress" },
  }),
  {
    ...published({
      id: "amaoto",
      name: "雨音レコード",
      category: "shopping",
      place: inHarbor(200, 60, "元町通"),
      links: [website("amaoto.example")],
    }),
    status: { kind: "listed", review: "awaitingReview" },
    ownership: null,
  },
  published({
    id: "nagi",
    name: "港の喫茶 なぎ",
    category: "cafe",
    place: inHarbor(300, 90, "海岸通三条下る"),
    links: [website("nagi.example")],
    icon: "seed-icon",
  }),
  // After `nagi`, whose links it would otherwise still find taken.
  draft({
    id: "nagi-copy",
    name: "なぎ 珈琲店",
    category: "cafe",
    links: [instagram("nagi-copy.example")],
    status: {
      kind: "awaitingConfirmation",
      place: inHarbor(301, 90, "海岸通三条下る"),
    },
  }),
  published({
    id: "minato",
    name: "洋食 みなと",
    category: "food",
    place: inHarbor(400, 120, "栄町通"),
    links: [website("minato.example")],
    photo: "seed-mizune",
  }),
  published({
    id: "shiori",
    name: "本の宿 しおり",
    category: "stay",
    place: inHarbor(500, 150, "北野町"),
    status: "withdrawn",
  }),
  published({
    id: "sumire",
    name: "花屋 すみれ",
    category: "shopping",
    place: inHarbor(600, 180, "三宮町"),
    status: "closed",
  }),
  draft({
    id: "maruta",
    name: "古道具 まるた",
    category: "shopping",
    links: [instagram("maruta.example")],
    status: { kind: "rejected", place: inHarbor(700, 210, "加納町") },
  }),
];

/** The reports that are open, by the store they are about. */
export const REPORTS = [
  {
    id: "seed-report-nagi",
    storeId: "seed-nagi",
    kind: "wrongInfo",
    createdAt: new Date("2026-12-12T01:05:00.000Z"),
  },
  {
    id: "seed-report-amaoto",
    storeId: "seed-amaoto",
    kind: "closed",
    createdAt: new Date("2026-12-11T09:40:00.000Z"),
  },
  {
    id: "seed-report-minato",
    storeId: "seed-minato",
    kind: "other",
    createdAt: new Date("2026-12-10T03:00:00.000Z"),
  },
] as const;

/** The surveys an admin sees. No place is known in the area of the running one. */
export const SURVEYS = [
  {
    id: "seed-survey-running",
    center: HARBOR,
    radiusMeters: 500,
    startedAt: new Date("2026-12-12T00:40:00.000Z"),
    status: { kind: "running", pageToken: null },
  },
  {
    id: "seed-survey-completed",
    center: TOWN,
    radiusMeters: 250,
    startedAt: new Date("2026-12-11T07:00:00.000Z"),
    status: { kind: "completed" },
  },
  {
    id: "seed-survey-cancelled",
    center: TOWN,
    radiusMeters: 1000,
    startedAt: new Date("2026-12-10T03:15:00.000Z"),
    status: { kind: "cancelled" },
  },
  {
    id: "seed-survey-failed",
    center: TOWN_WITHOUT_PHOTOS,
    radiusMeters: 1000,
    startedAt: new Date("2026-12-09T03:15:00.000Z"),
    status: { kind: "failed" },
  },
] as const;

/**
 * An admin. The cookie works as for `SAMPLE_USERS`, and so does a login with
 * the email.
 */
export const SAMPLE_ADMIN = {
  id: "seed-admin",
  token: "sample-admin",
  email: "admin@example.jp",
} as const;

/** A merged store comes after the one it points to. */
export const STORES: readonly Store[] = [
  ...town,
  ...townWithoutPhotos,
  ...crowdedTown,
  ...harbor,
];

/** How many people saved a store, and how many of them were there. */
export const COUNTS = [
  { storeId: StoreId.create("seed-mizune"), saved: 128, visited: 46 },
  { storeId: StoreId.create("seed-takase"), saved: 1, visited: 0 },
] as const;

type SampleSave = Readonly<{
  storeId: StoreId;
  savedAt: Date;
  visitedAt?: readonly Date[];
  memo?: string;
}>;

const samplesOf = (
  cafe: string,
  letters: string,
  records: string,
): readonly SampleSave[] => [
  {
    storeId: StoreId.create(cafe),
    savedAt: new Date("2026-12-12T05:00:00.000Z"),
    visitedAt: [
      new Date("2026-11-15T04:10:00.000Z"),
      new Date("2026-12-02T06:30:00.000Z"),
      new Date("2026-12-12T05:20:00.000Z"),
    ],
    memo: "窓際の席で、季節のケーキを。",
  },
  {
    storeId: StoreId.create(letters),
    savedAt: new Date("2026-12-05T05:00:00.000Z"),
    memo: "活版印刷のカードを探す",
  },
  {
    storeId: StoreId.create(records),
    savedAt: new Date("2026-11-28T05:00:00.000Z"),
    visitedAt: [new Date("2026-11-28T07:42:00.000Z")],
  },
];

/**
 * Users with saves. The cookie `__Host-wynd-user` with the token as its value
 * opens the app as one of them.
 */
export const SAMPLE_USERS: readonly Readonly<{
  id: string;
  token: string;
  saves: readonly SampleSave[];
}>[] = [
  {
    id: "seed-user-2",
    token: "sample-regular",
    saves: samplesOf("seed-mizune", "seed-letters", "seed-records"),
  },
  {
    id: "seed-user-plain",
    token: "sample-plain",
    saves: samplesOf(
      "seed-plain-mizune",
      "seed-crowded-2",
      "seed-plain-records",
    ),
  },
  {
    id: "seed-user-3",
    token: "sample-mixed",
    saves: samplesOf("seed-mizune", "seed-crowded-2", "seed-plain-records"),
  },
  {
    id: "seed-user-ended",
    token: "sample-ended",
    saves: [
      {
        storeId: StoreId.create("seed-tsugumi"),
        savedAt: new Date("2026-12-12T05:00:00.000Z"),
        visitedAt: [new Date("2025-12-31T15:30:00.000Z")],
      },
      {
        storeId: StoreId.create("seed-atelier"),
        savedAt: new Date("2026-12-05T05:00:00.000Z"),
        memo: "展示の案内をもらった、駅前の小さな工房",
      },
      {
        storeId: StoreId.create("seed-draft"),
        savedAt: new Date("2026-12-04T05:00:00.000Z"),
      },
      {
        storeId: StoreId.create("seed-closed"),
        savedAt: new Date("2026-12-03T05:00:00.000Z"),
        visitedAt: [new Date("2026-12-03T05:00:00.000Z")],
        memo: "試聴したジャズのレコード",
      },
      {
        storeId: StoreId.create("seed-plain-records"),
        savedAt: new Date("2026-12-02T05:00:00.000Z"),
      },
      {
        storeId: StoreId.create("seed-long-name"),
        savedAt: new Date("2026-12-01T05:00:00.000Z"),
        visitedAt: [new Date("2026-12-01T05:00:00.000Z")],
        memo: "季節の野菜の定食がおすすめと聞いた。週末は混むので平日の昼に行く。予約は前の日まで。次は家族といっしょに行きたい。",
      },
    ],
  },
];
