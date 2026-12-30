import { GeoPoint } from "@repo/core/domain/shared/geo";
import { err, ok } from "@repo/core/lib/result";
import { describe, expect, it, vi } from "vitest";
import type { LiveStore } from "../entity";
import type { LinkProfile } from "../ports/linkProfileSource";
import type { PlaceMatch } from "../ports/placeDirectory";
import {
  type IntakeHints,
  type IntakeSources,
  StoreIntake,
} from "../storeIntake";
import {
  Address,
  type ImageKey,
  type PlaceRef,
  StoreLink,
  StoreName,
} from "../valueObject";

const parsed = <T>(result: { ok: true; value: T } | { ok: false }) => {
  if (!result.ok || result.value === null) throw new Error("invalid");
  return result.value as NonNullable<T>;
};
const link = (url: string) => parsed(StoreLink.parse(url));

const INSTAGRAM = link("https://instagram.com/hinata_cafe");
const SITE = link("https://hinata.example");
const NEAR = parsed(GeoPoint.create({ lat: 35, lng: 139 }));
const NO_HINTS: IntakeHints = {
  name: null,
  address: null,
  near: null,
  place: null,
  extraLinks: [],
};
const PROFILE: LinkProfile = {
  displayName: "Hinata Cafe",
  bio: "谷中の喫茶店",
  iconUrl: "https://cdn.example/i.jpg",
  professional: true,
};
const MATCH: PlaceMatch = {
  placeRef: "PR1" as PlaceRef,
  name: parsed(StoreName.parse("喫茶ひなた")),
  place: { address: parsed(Address.parse("谷中1-1")), location: NEAR },
  categoryHint: "cafe",
  links: [],
};

const sources = (
  profile: LinkProfile | null | "unavailable" = PROFILE,
  match: PlaceMatch | null | "unavailable" = MATCH,
  icon: ImageKey | "unavailable" = "K1" as ImageKey,
) => ({
  profiles: {
    fetch: vi.fn<IntakeSources["profiles"]["fetch"]>(async () =>
      profile === "unavailable"
        ? err({ kind: "SourceUnavailable" })
        : ok(profile),
    ),
  },
  places: {
    lookup: vi.fn<IntakeSources["places"]["lookup"]>(async () =>
      match === "unavailable"
        ? err({ kind: "DirectoryUnavailable" })
        : ok(match),
    ),
  },
  images: {
    putFromUrl: vi.fn<IntakeSources["images"]["putFromUrl"]>(async () =>
      icon === "unavailable" ? err({ kind: "ImageUnavailable" }) : ok(icon),
    ),
  },
});

describe("StoreIntake.fill", () => {
  it("puts the profile, the place and the icon together", async () => {
    const from = sources();
    expect(await StoreIntake.fill(from, INSTAGRAM, NO_HINTS)).toEqual({
      links: [INSTAGRAM],
      name: "喫茶ひなた",
      place: MATCH.place,
      placeRef: "PR1",
      category: "cafe",
      profile: { iconKey: "K1", bio: "谷中の喫茶店" },
      favored: true,
    });
    expect(from.images.putFromUrl).toHaveBeenCalledWith(PROFILE.iconUrl);
    expect(from.places.lookup).toHaveBeenCalledWith({
      name: "Hinata Cafe",
      address: null,
      text: "谷中の喫茶店",
      near: null,
    });
  });

  it("looks the place up with what the user knows first", async () => {
    const from = sources();
    const hints = { ...NO_HINTS, name: "ひなた", address: "谷中", near: NEAR };
    await StoreIntake.fill(from, INSTAGRAM, hints);
    expect(from.places.lookup).toHaveBeenCalledWith({
      name: "ひなた",
      address: "谷中",
      text: "谷中の喫茶店",
      near: NEAR,
    });
  });

  it("goes on without the services that are not available", async () => {
    const from = sources("unavailable", "unavailable");
    expect(await StoreIntake.fill(from, INSTAGRAM, NO_HINTS)).toEqual({
      links: [INSTAGRAM],
      name: null,
      place: null,
      placeRef: null,
      category: "other",
      profile: null,
      favored: false,
    });
    expect(from.images.putFromUrl).not.toHaveBeenCalled();
  });

  it("goes on without an icon that could not be taken", async () => {
    const from = sources(PROFILE, MATCH, "unavailable");
    const { profile } = await StoreIntake.fill(from, INSTAGRAM, NO_HINTS);
    expect(profile).toEqual({ iconKey: null, bio: "谷中の喫茶店" });
  });

  it("keeps the icon without a bio that is too long", async () => {
    const from = sources({ ...PROFILE, bio: "あ".repeat(1001) });
    const { profile } = await StoreIntake.fill(from, INSTAGRAM, NO_HINTS);
    expect(profile).toEqual({ iconKey: "K1", bio: null });
  });

  it.each([
    ["Hinata Cafe", "ひなた", "Hinata Cafe"],
    ["a\nb", "ひなた", "ひなた"],
    [" ", "ひなた", "ひなた"],
    [null, "ひなた", "ひなた"],
    [null, "a\nb", null],
  ])("without a place, names %j and %j as %j", async (shown, hint, name) => {
    const from = sources({ ...PROFILE, displayName: shown }, null);
    const hints = { ...NO_HINTS, name: hint };
    expect((await StoreIntake.fill(from, INSTAGRAM, hints)).name).toBe(name);
  });

  it("takes a place that is known already", async () => {
    const from = sources(PROFILE, null);
    const hints = { ...NO_HINTS, place: { ...MATCH, categoryHint: null } };
    const facts = await StoreIntake.fill(from, INSTAGRAM, hints);
    expect(facts).toMatchObject({ placeRef: "PR1", category: "other" });
    expect(from.places.lookup).not.toHaveBeenCalled();
  });

  it("holds each link once", async () => {
    const hints = { ...NO_HINTS, extraLinks: [SITE, INSTAGRAM, SITE] };
    const { links } = await StoreIntake.fill(sources(), INSTAGRAM, hints);
    expect(links).toEqual([INSTAGRAM, SITE]);
  });

  it("does not favor an account that is not professional", async () => {
    const from = sources({ ...PROFILE, professional: false });
    const { favored } = await StoreIntake.fill(from, INSTAGRAM, NO_HINTS);
    expect(favored).toBe(false);
  });
});

describe("StoreIntake.resolve", () => {
  const STORE = { id: "S1" } as unknown as LiveStore;
  const stores = (byLink: LiveStore | null, byPlace: LiveStore | null) => ({
    findByLinkKey: async () => byLink,
    findByPlaceRef: async () => byPlace,
  });

  it("asks no service about a link that a store has", async () => {
    const from = sources();
    expect(
      await StoreIntake.resolve(stores(STORE, null), from, INSTAGRAM, NO_HINTS),
    ).toEqual({ kind: "existing", store: STORE, facts: null });
    expect(from.profiles.fetch).not.toHaveBeenCalled();
  });

  it("tells a store found at the place from a new one", async () => {
    const facts = await StoreIntake.fill(sources(), INSTAGRAM, NO_HINTS);
    const resolve = (byPlace: LiveStore | null) =>
      StoreIntake.resolve(
        stores(null, byPlace),
        sources(),
        INSTAGRAM,
        NO_HINTS,
      );
    expect(await resolve(STORE)).toEqual({
      kind: "existing",
      store: STORE,
      facts,
    });
    expect(await resolve(null)).toEqual({ kind: "new", facts });
  });
});
