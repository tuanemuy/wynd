import { GeoPoint } from "@repo/core/domain/shared/geo";
import { StoreId } from "@repo/core/domain/shared/id";
import { err, ok } from "@repo/core/lib/result";
import { describe, expect, it } from "vitest";
import { OwnerSession } from "../../account/entity";
import type { TokenHash } from "../../account/valueObject";
import { type DraftStore, type PublishedStore, Store } from "../entity";
import { StoreIntake } from "../storeIntake";
import {
  Address,
  type ImageKey,
  type IntakeFacts,
  type PlaceRef,
  StoreLink,
  StoreName,
  StoreProfile,
} from "../valueObject";

const parsed = <T>(result: { ok: true; value: T } | { ok: false }) => {
  if (!result.ok || result.value === null) throw new Error("invalid");
  return result.value as NonNullable<T>;
};
const now = new Date(0);
const ownerOf = (accountId: string, handle: string) =>
  parsed(
    OwnerSession.issue(
      "h" as TokenHash,
      {
        identity: { provider: "instagram", accountId },
        handle,
        professional: true,
      },
      now,
    ),
  ).owner;
const X = ownerOf("1", "minato");
const Y = ownerOf("2", "minato");

const name = (raw: string) => parsed(StoreName.parse(raw));
const place = (address: string) => ({
  address: parsed(Address.parse(address)),
  location: parsed(GeoPoint.create({ lat: 35, lng: 139 })),
});
const profile = (iconKey: string | null, bio: string | null) =>
  parsed(StoreProfile.create({ iconKey: iconKey as ImageKey | null, bio }));

const base: IntakeFacts = {
  links: [StoreLink.forOwner(X)],
  name: name("見つけた名前"),
  place: place("谷中1-1"),
  placeRef: "P" as PlaceRef,
  category: "cafe",
  profile: profile("K", "見つけた紹介文"),
  favored: true,
};
const draft: DraftStore = {
  id: StoreId.create("s"),
  kind: "draft",
  name: name("港珈琲"),
  category: "bar",
  links: [parsed(StoreLink.parse("https://minato.example")), base.links[0]],
  placeRef: null,
  profile: profile(null, "店の紹介文"),
  favored: false,
  status: { kind: "awaitingConfirmation", place: place("根津2-2") },
  createdAt: new Date(5),
  version: 3,
};
const unowned: PublishedStore = {
  ...draft,
  kind: "published",
  name: name("港珈琲"),
  place: place("根津2-2"),
  status: { kind: "listed", review: "settled" },
  ownership: null,
};
const owned = parsed(Store.verify(unowned, X)) as PublishedStore &
  Readonly<{ ownership: { photoKey: ImageKey | null } }>;

describe("StoreLink.forOwner", () => {
  it("is the link that the URL of the account gives", () => {
    expect(StoreLink.forOwner(X)).toEqual(
      parsed(StoreLink.parse("https://www.instagram.com/minato/")),
    );
  });

  it("refuses a handle that the service does not have", () => {
    for (const handle of ["", "p", "a/b"]) {
      expect(() => StoreLink.forOwner(ownerOf("1", handle))).toThrow();
    }
  });
});

describe("Store.verify", () => {
  it("settles the review", () => {
    const waiting: PublishedStore = {
      ...unowned,
      status: { kind: "listed", review: "awaitingReview" },
      ownership: null,
    };
    expect(parsed(Store.verify(waiting, X))).toEqual(owned);
    expect(owned.status).toEqual({ kind: "listed", review: "settled" });
  });

  it.each([
    { kind: "closed" },
    { kind: "withdrawn", wasClosed: true },
  ] as const)("keeps the state $kind", (status) => {
    const store = { ...unowned, status } as PublishedStore;
    expect(parsed(Store.verify(store, X)).status).toEqual(status);
  });

  it("changes nothing for the same owner", () => {
    const withPhoto = parsed(Store.setPhoto(owned, X, "K1" as ImageKey));
    expect(parsed(Store.verify(withPhoto, X))).toBe(withPhoto);
  });

  it("refuses another owner and a store without the link", () => {
    const failed = { ok: false, error: { kind: "NotClaimable" } };
    expect(Store.verify(owned, Y)).toEqual(failed);
    expect(Store.verify(unowned, ownerOf("1", "other"))).toEqual(failed);
  });
});

describe("Store.isClaimableBy", () => {
  it("needs a store that has a page", () => {
    expect(Store.isClaimableBy(unowned, X)).toBe(true);
    expect(Store.isClaimableBy(owned, X)).toBe(true);
    expect(Store.isClaimableBy(draft, X)).toBe(false);
  });
});

describe("Store.registrationFacts", () => {
  it("takes what was found for a new store", () => {
    const { name, place, category, profile } = base;
    expect(Store.registrationFacts(null, base)).toEqual({
      name,
      place,
      category,
      profile,
    });
  });

  it("prefers what the store has", () => {
    expect(Store.registrationFacts(draft, base)).toEqual({
      name: "港珈琲",
      place: place("根津2-2"),
      category: "bar",
      profile: { iconKey: null, bio: "店の紹介文" },
    });
  });

  it("fills in what the store lacks", () => {
    const empty: DraftStore = {
      ...draft,
      name: null,
      category: "other",
      profile: null,
      status: { kind: "rejected", place: null },
    };
    const { name, place, category, profile } = base;
    expect(Store.registrationFacts(empty, base)).toEqual({
      name,
      place,
      category,
      profile,
    });
  });
});

describe("Store.claim", () => {
  const facts = {
    name: name("新しい名前"),
    place: place("千駄木3-3"),
    category: "food",
  } as const;
  const made = { id: StoreId.create("n"), now };
  const ownership = {
    identity: X.identity,
    linkKey: "instagram:minato",
    photoKey: null,
  };

  it("makes a store from what was found", () => {
    expect(Store.claim(null, X, made, base, facts)).toEqual({
      ...base,
      ...facts,
      id: "n",
      createdAt: now,
      version: 0,
      kind: "published",
      status: { kind: "listed", review: "settled" },
      ownership,
    });
  });

  it.each([
    draft.status,
    { kind: "awaitingAddress" },
    { kind: "rejected", place: null },
  ] as const)("registers one that is $kind", (status) => {
    expect(Store.claim({ ...draft, status }, X, made, base, facts)).toEqual({
      ...draft,
      ...facts,
      kind: "published",
      placeRef: "P",
      favored: true,
      status: { kind: "listed", review: "settled" },
      ownership,
    });
  });
});

describe("what only the owner does", () => {
  const forbidden = { ok: false, error: { kind: "Forbidden" } };

  it.each([
    [{ kind: "listed", review: "settled" }],
    [{ kind: "closed" }],
  ] as const)("withdraws and brings back a store that is $kind", (status) => {
    const store = { ...owned, status } as PublishedStore;
    const withdrawn = parsed(Store.withdraw(store, X));
    expect(withdrawn).toEqual({
      ...store,
      status: { kind: "withdrawn", wasClosed: status.kind === "closed" },
    });
    expect(parsed(Store.restore(withdrawn, X))).toEqual(store);
  });

  it("does neither twice", () => {
    const withdrawn = parsed(Store.withdraw(owned, X));
    expect(Store.withdraw(withdrawn, X)).toEqual({
      ok: false,
      error: { kind: "NotWithdrawable" },
    });
    expect(Store.restore(owned, X)).toEqual({
      ok: false,
      error: { kind: "NotWithdrawn" },
    });
  });

  it("puts a photo on and takes it off", () => {
    const photo = "K1" as ImageKey;
    const shown = parsed(Store.setPhoto(owned, X, photo));
    expect(shown).toEqual({
      ...owned,
      ownership: { ...owned.ownership, photoKey: photo },
    });
    expect(parsed(Store.setPhoto(shown, X, null))).toEqual(owned);
    expect(parsed(Store.release(shown, X))).toEqual(unowned);
  });

  it("refuses everyone else before it looks at the state", () => {
    const photo = "K1" as ImageKey;
    for (const store of [owned, parsed(Store.withdraw(owned, X))]) {
      expect(Store.withdraw(store, Y)).toEqual(forbidden);
      expect(Store.restore(store, Y)).toEqual(forbidden);
      expect(Store.setPhoto(store, Y, photo)).toEqual(forbidden);
      expect(Store.release(store, Y)).toEqual(forbidden);
    }
    for (const store of [unowned, draft]) {
      expect(Store.release(store, X)).toEqual(forbidden);
    }
  });
});

describe("StoreIntake.prefillForOwner", () => {
  it("favors the owner also when nothing could be found out", async () => {
    const sources = {
      profiles: {
        fetch: async () => err({ kind: "SourceUnavailable" } as const),
      },
      places: { lookup: async () => ok(null) },
      images: {
        putFromUrl: async () => err({ kind: "ImageUnavailable" } as const),
      },
    };
    expect(await StoreIntake.prefillForOwner(sources, X)).toMatchObject({
      links: [{ key: "instagram:minato" }],
      name: null,
      favored: true,
    });
  });
});
