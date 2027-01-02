import { GeoPoint } from "@repo/core/domain/shared/geo";
import { StoreId } from "@repo/core/domain/shared/id";
import { describe, expect, it } from "vitest";
import { type DraftStore, type PublishedStore, Store } from "../entity";
import {
  Address,
  type ImageKey,
  type IntakeFacts,
  type LinkKey,
  type Place,
  type PlaceRef,
  type StoreLink,
  StoreName,
  StoreProfile,
} from "../valueObject";

const parsed = <T>(result: { ok: true; value: T } | { ok: false }) => {
  if (!result.ok || result.value === null) throw new Error("invalid");
  return result.value as NonNullable<T>;
};

const name = (raw: string) => parsed(StoreName.parse(raw));
const place = (
  lat: number,
  lng: number,
  address = "東京都台東区谷中1-2-3",
) => ({
  address: parsed(Address.parse(address)),
  location: parsed(GeoPoint.create({ lat, lng })),
});
const link: StoreLink = {
  kind: "instagram",
  url: "https://instagram.com/a",
  handle: "a",
  key: "instagram:a" as LinkKey,
};
const base = {
  id: StoreId.create("s"),
  links: [link] as const,
  category: "cafe" as const,
  profile: null,
  placeRef: null,
  favored: false,
  createdAt: new Date(0),
  version: 1,
};
const listed: PublishedStore = {
  ...base,
  kind: "published",
  name: name("港 珈琲&茶"),
  place: place(35.72, 139.76),
  status: { kind: "listed", review: "settled" },
  ownership: null,
};
const ownership = (photoKey: string | null) => ({
  identity: { provider: "instagram" as const, accountId: "1" },
  linkKey: link.key,
  photoKey: photoKey as ImageKey | null,
});
const draft: DraftStore = {
  ...base,
  kind: "draft",
  name: null,
  status: { kind: "awaitingAddress" },
};

const states: readonly [string, Store, boolean, boolean][] = [
  ["listed", listed, true, true],
  [
    "awaiting review",
    {
      ...listed,
      status: { kind: "listed", review: "awaitingReview" },
      ownership: null,
    },
    true,
    true,
  ],
  ["closed", { ...listed, status: { kind: "closed" } }, false, true],
  [
    "withdrawn",
    { ...listed, status: { kind: "withdrawn", wasClosed: true } },
    false,
    false,
  ],
  ["draft", draft, false, false],
  [
    "merged",
    {
      kind: "merged",
      id: base.id,
      mergedInto: StoreId.create("t"),
      version: 1,
    },
    false,
    false,
  ],
];

describe("Store", () => {
  it.each(states)("%s: explorable and public", (_, store, explorable, pub) => {
    expect(Store.isExplorable(store)).toBe(explorable);
    expect(Store.isPublic(store)).toBe(pub);
  });

  const waiting: DraftStore = {
    ...draft,
    name: name("港"),
    status: { kind: "awaitingConfirmation", place: place(35, 139) },
    version: 3,
  };
  const rejected = (at: Place | null): DraftStore => ({
    ...draft,
    status: { kind: "rejected", place: at },
  });

  it.each<[string, Store, boolean]>([
    ["listed", listed, true],
    ["closed", { ...listed, status: { kind: "closed" } }, true],
    [
      "withdrawn",
      { ...listed, status: { kind: "withdrawn", wasClosed: true } },
      false,
    ],
    ["awaiting confirmation", waiting, true],
    ["awaiting address", draft, true],
    ["rejected", rejected(null), false],
    [
      "merged",
      { kind: "merged", id: base.id, mergedInto: base.id, version: 1 },
      false,
    ],
  ])("%s: savable", (_, store, savable) => {
    expect(Store.isSavable(store)).toBe(savable);
  });

  it("tells the savers one state for all that is awaited", () => {
    const stores = [listed, waiting, draft, rejected(null)] as const;
    expect(stores.map(Store.savedStatus)).toEqual([
      "listed",
      "awaiting",
      "awaiting",
      "rejected",
    ]);
  });

  it("finds the place of every form that has one", () => {
    const at = place(35, 139);
    expect(
      [listed, waiting, draft, rejected(at), rejected(null)].map(Store.placeOf),
    ).toEqual([listed.place, at, null, at, null]);
  });

  describe("reconsider", () => {
    const published = {
      ...waiting,
      kind: "published",
      place: place(35, 139),
      status: { kind: "listed", review: "awaitingReview" },
      ownership: null,
    };

    it("lists a waiting store from the second saver on", () => {
      expect(Store.reconsider(waiting, 1, null)).toBe(waiting);
      expect(Store.reconsider(waiting, 2, null)).toEqual(published);
      expect(Store.reconsider(waiting, 3, null)).toEqual(published);
    });

    it("lists a favored one without savers", () => {
      const favored = { ...waiting, favored: true };
      expect(Store.reconsider(favored, 0, null)).toEqual({
        ...published,
        favored: true,
      });
    });

    it("lists one that a survey found without savers", () => {
      expect(Store.reconsider(waiting, 0, "survey")).toEqual(published);
      expect(Store.reconsider(waiting, 0, "admin")).toBe(waiting);
    });

    it("leaves every other store as it is", () => {
      for (const store of [
        listed,
        draft,
        rejected(place(35, 139)),
        { ...waiting, name: null },
        { ...draft, name: name("港") },
      ]) {
        expect(Store.reconsider(store, 9, "survey")).toBe(store);
      }
    });
  });

  it("searches Google Maps for the name and the address", () => {
    const url = Store.googleMapsUrl(listed);
    expect(url).toMatch(
      /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=[^&#\s]+$/,
    );
    expect(new URL(url).searchParams.get("query")).toBe(
      "港 珈琲&茶 東京都台東区谷中1-2-3",
    );
  });

  describe("preview", () => {
    const revision = (store: PublishedStore) => Store.preview(store).revision;

    it("shows the photo of the owner", () => {
      const store = { ...listed, ownership: ownership("P") } as PublishedStore;
      expect(Store.preview(store)).toEqual({
        storeId: listed.id,
        revision: expect.stringMatching(/^[\w-]+$/),
        name: listed.name,
        category: "cafe",
        address: listed.place.address,
        location: listed.place.location,
        photoKey: "P",
      });
      expect(Store.preview(listed).photoKey).toBeNull();
    });

    it("keeps the revision when nothing it shows changes", () => {
      const others: Partial<PublishedStore>[] = [
        { status: { kind: "closed" } },
        { version: 9 },
        { ownership: ownership(null) } as Partial<PublishedStore>,
      ];
      for (const other of others) {
        expect(revision({ ...listed, ...other } as PublishedStore)).toBe(
          revision(listed),
        );
      }
    });

    it("changes the revision with each thing it shows", () => {
      const revisions = [
        listed,
        { ...listed, name: name("別の店") },
        { ...listed, category: "bar" },
        { ...listed, place: place(35.72, 139.76, "別の書き方の住所") },
        { ...listed, place: place(35.73, 139.76) },
        { ...listed, place: place(35.72, 139.77) },
        { ...listed, ownership: ownership("P") },
        { ...listed, ownership: ownership("Q") },
      ].map((store) => revision(store as PublishedStore));
      expect(new Set(revisions).size).toBe(revisions.length);
    });
  });
});

describe("the sources of a store", () => {
  const key = (raw: string) => raw as LinkKey;
  const site: StoreLink = {
    kind: "website",
    url: "https://a.example",
    handle: null,
    key: key("website:a.example"),
  };
  const profile = parsed(
    StoreProfile.create({ iconKey: "icon" as ImageKey, bio: null }),
  );
  const facts: IntakeFacts = {
    links: [site],
    name: name("別の名前"),
    place: place(35, 139),
    placeRef: "R1" as PlaceRef,
    category: "bar",
    profile,
    favored: true,
  };

  it("fills in what is missing and keeps the links once each", () => {
    expect(
      Store.combineSources(listed, { ...facts, links: [link, site] }),
    ).toEqual({ links: [link, site], placeRef: "R1", profile, favored: true });
  });

  it("keeps what the first one has", () => {
    const first = { ...facts, favored: true };
    const other = parsed(StoreProfile.create({ iconKey: null, bio: "b" }));
    expect(
      Store.combineSources(first, {
        links: [],
        placeRef: "R2" as PlaceRef,
        profile: other,
        favored: false,
      }),
    ).toEqual({ links: [site], placeRef: "R1", profile, favored: true });
  });

  it("favors a store only when one of the two is favored", () => {
    const plain = { ...facts, favored: false };
    expect(Store.combineSources(listed, plain).favored).toBe(false);
  });

  it("changes nothing but the sources of a store with a place", () => {
    expect(Store.addSources(listed, facts)).toEqual({
      ...listed,
      links: [link, site],
      placeRef: "R1",
      profile,
      favored: true,
    });
  });

  it("gives a store that awaits its address the place and a name", () => {
    expect(Store.addSources(draft, facts)).toMatchObject({
      name: "別の名前",
      category: "cafe",
      status: { kind: "awaitingConfirmation", place: facts.place },
    });
    expect(
      Store.addSources({ ...draft, name: name("港") }, facts),
    ).toMatchObject({ name: "港", status: { kind: "awaitingConfirmation" } });
  });

  it.each([
    ["without a place", draft, { ...facts, place: null }],
    [
      "that awaits confirmation",
      {
        ...draft,
        status: { kind: "awaitingConfirmation", place: place(1, 1) },
      } as DraftStore,
      facts,
    ],
    [
      "that is rejected",
      { ...draft, status: { kind: "rejected", place: null } } as DraftStore,
      facts,
    ],
  ])("leaves the name and the state of one %s", (_, store, added) => {
    const { name: before, status } = store;
    expect(Store.addSources(store, added)).toMatchObject({
      name: before,
      status,
    });
  });

  const now = new Date("2026-05-01T10:00Z");
  const create = (
    overrides: Partial<IntakeFacts>,
    origin: "userSave" | "admin" | "survey" = "userSave",
  ) =>
    Store.createFromIntake(
      StoreId.create("n"),
      { ...facts, ...overrides },
      origin,
      now,
    );

  it("lists a new store of a favored account for review", () => {
    expect(create({}, "admin")).toEqual({
      ...facts,
      id: "n",
      kind: "published",
      status: { kind: "listed", review: "awaitingReview" },
      ownership: null,
      createdAt: now,
      version: 0,
    });
  });

  it("lists a new store that a survey found for review", () => {
    expect(create({ favored: false }, "survey")).toMatchObject({
      kind: "published",
      favored: false,
      status: { kind: "listed", review: "awaitingReview" },
    });
  });

  it.each([
    "userSave",
    "admin",
  ] as const)("makes any other new store wait (%s)", (origin) => {
    const { place: at, ...rest } = facts;
    expect(create({ favored: false }, origin)).toEqual({
      ...rest,
      favored: false,
      id: "n",
      kind: "draft",
      status: { kind: "awaitingConfirmation", place: at },
      createdAt: now,
      version: 0,
    });
  });

  it("makes a new store without a place wait for its address", () => {
    for (const origin of ["userSave", "survey"] as const) {
      expect(create({ place: null }, origin).status).toEqual({
        kind: "awaitingAddress",
      });
    }
  });
});
