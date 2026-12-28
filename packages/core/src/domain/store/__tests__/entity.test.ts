import { GeoPoint } from "@repo/core/domain/shared/geo";
import { StoreId } from "@repo/core/domain/shared/id";
import { describe, expect, it } from "vitest";
import { type DraftStore, type PublishedStore, Store } from "../entity";
import {
  Address,
  type ImageKey,
  type LinkKey,
  type StoreLink,
  StoreName,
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
        location: listed.place.location,
        photoKey: "P",
      });
      expect(Store.preview(listed).photoKey).toBeNull();
    });

    it("keeps the revision when nothing it shows changes", () => {
      const others: Partial<PublishedStore>[] = [
        { status: { kind: "closed" } },
        { version: 9 },
        { place: place(35.72, 139.76, "別の書き方の住所") },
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
        { ...listed, place: place(35.73, 139.76) },
        { ...listed, place: place(35.72, 139.77) },
        { ...listed, ownership: ownership("P") },
        { ...listed, ownership: ownership("Q") },
      ].map((store) => revision(store as PublishedStore));
      expect(new Set(revisions).size).toBe(revisions.length);
    });
  });
});
