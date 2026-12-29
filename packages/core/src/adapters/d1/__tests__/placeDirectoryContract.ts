import { Circle, GeoPoint } from "@repo/core/domain/shared/geo";
import type {
  LocationCandidate,
  PlaceDirectory,
  PlaceHint,
  PlaceMatch,
} from "@repo/core/domain/store/ports/placeDirectory";
import { Address, type Category } from "@repo/core/domain/store/valueObject";
import { describe, expect, it, vi } from "vitest";
import { failure, placeRef, point, storeName, unwrap } from "./fixtures";

type Setup = Readonly<{
  /** A directory that holds exactly these. */
  holding(locations: readonly LocationCandidate[]): Promise<PlaceDirectory>;
  /** A directory that holds exactly these places. */
  holdingPlaces(places: readonly PlaceMatch[]): Promise<PlaceDirectory>;
  /** A directory that holds exactly these addresses. */
  holdingAddresses(
    addresses: Readonly<Record<string, GeoPoint>>,
  ): Promise<PlaceDirectory>;
  unreachable(): PlaceDirectory;
  /** Refuses every search because of a limit. */
  refusing(): PlaceDirectory;
  /** A token that the directory no longer takes, made from one that it gave. */
  outdated(token: string): string;
}>;

const SHIBUYA_WARD: LocationCandidate = {
  label: "渋谷区",
  kind: "area",
  location: point(35.664, 139.6982),
};
const SHIBUYA_STATION: LocationCandidate = {
  label: "渋谷駅",
  kind: "station",
  location: point(35.658, 139.7016),
};
const DAIKANYAMA: LocationCandidate = {
  label: "代官山駅",
  kind: "station",
  location: point(35.648, 139.7032),
};

const inShinjuku = (count: number): LocationCandidate[] =>
  Array.from({ length: count }, (_, i) => ({
    label: `新宿${i + 1}丁目`,
    kind: "area",
    location: point(35.69, 139.7 + i / 1000),
  }));

const matchOf = (
  id: string,
  name: string,
  address: string,
  categoryHint: Category | null,
  links: readonly string[] = [],
): PlaceMatch => ({
  placeRef: placeRef(id),
  name: storeName(name),
  place: {
    address: unwrap(Address.parse(address)),
    location: point(35.664, 139.699),
  },
  categoryHint,
  links,
});
const P1 = matchOf("p1", "Cafe Luna", "東京都渋谷区神南1-1-1", "cafe", [
  "https://cafe-luna.example",
]);

const A1 = unwrap(
  Circle.create({ center: point(35.664, 139.699), radiusMeters: 1000 }),
);
/** `count` places in A1. */
const inA1 = (count: number): PlaceMatch[] =>
  Array.from({ length: count }, (_, i) => ({
    ...matchOf(`a${i}`, `店${i}`, `東京都渋谷区神南1-1-${i + 1}`, "cafe"),
    place: {
      address: unwrap(Address.parse(`東京都渋谷区神南1-1-${i + 1}`)),
      // Several on one parallel, and in another order than the ids.
      location: point(35.664 - Math.floor(i / 3) / 10_000, 139.699),
    },
  }));
const refsOf = (places: readonly PlaceMatch[]) =>
  places.map(({ placeRef }) => placeRef).sort();

const address = (raw: string) => unwrap(Address.parse(raw));
const JINNAN = address("東京都渋谷区神南1-1-1");

const hint = (values: Partial<PlaceHint>): PlaceHint => ({
  name: null,
  address: null,
  text: null,
  near: null,
  ...values,
});

/** Every adapter of `PlaceDirectory` keeps this, and so do its fakes. */
export function describePlaceDirectory(name: string, setup: Setup): void {
  const countOf = async (stored: number, limit: number) => {
    const directory = await setup.holding([
      SHIBUYA_WARD,
      ...inShinjuku(stored),
    ]);
    return unwrap(await directory.searchLocations("新宿", limit)).length;
  };

  const lookUp = async (
    places: readonly PlaceMatch[],
    values: Partial<PlaceHint>,
  ) => (await setup.holdingPlaces(places)).lookup(hint(values));

  describe(`PlaceDirectory: ${name}`, () => {
    it("TC-ports-placeDirectory-01 finds a place by its name and address", async () => {
      expect(
        await lookUp([P1], {
          name: "Cafe Luna",
          address: "東京都渋谷区神南1-1-1",
        }),
      ).toEqual({ ok: true, value: P1 });
    });

    it("TC-ports-placeDirectory-02 finds a place by a name of its own", async () => {
      expect(await lookUp([P1], { name: "Cafe Luna" })).toEqual({
        ok: true,
        value: P1,
      });
    });

    it("TC-ports-placeDirectory-03 finds the only place of an address", async () => {
      expect(await lookUp([P1], { address: "東京都渋谷区神南1-1-1" })).toEqual({
        ok: true,
        value: P1,
      });
    });

    it("TC-ports-placeDirectory-04 finds a place without links", async () => {
      const P2 = matchOf(
        "p2",
        "Sol Books",
        "東京都渋谷区神南2-2-2",
        "shopping",
      );
      expect(await lookUp([P1, P2], { name: "Sol Books" })).toEqual({
        ok: true,
        value: { ...P2, links: [] },
      });
    });

    it("TC-ports-placeDirectory-05 does not choose between two places", async () => {
      const places = ["1-1-1", "2-2-2"].map((block) =>
        matchOf(block, "Cafe Star", `東京都渋谷区神南${block}`, "cafe"),
      );
      expect(await lookUp(places, { name: "Cafe Star" })).toEqual({
        ok: true,
        value: null,
      });
    });

    it("TC-ports-placeDirectory-06 finds no place for unknown hints", async () => {
      expect(
        await lookUp([P1], { name: "存在しない店", address: "存在しない住所" }),
      ).toEqual({ ok: true, value: null });
    });

    it("TC-ports-placeDirectory-07 needs a name or an address", async () => {
      expect(
        await lookUp([P1], {
          text: "Cafe Luna 東京都渋谷区神南1-1-1",
          near: point(35.664, 139.699),
        }),
      ).toEqual({ ok: true, value: null });
    });

    it("TC-ports-placeDirectory-08 looks nothing up when it cannot be reached", async () => {
      expect(
        await setup.unreachable().lookup(hint({ name: "Cafe Luna" })),
      ).toEqual(failure("DirectoryUnavailable"));
    });

    it("TC-ports-placeDirectory-09 looks nothing up when it refuses", async () => {
      expect(
        await setup.refusing().lookup(hint({ name: "Cafe Luna" })),
      ).toEqual(failure("DirectoryUnavailable"));
    });

    it("TC-ports-placeDirectory-10 locates an address", async () => {
      const directory = await setup.holdingAddresses({
        [JINNAN]: point(35.664, 139.699),
      });
      expect(await directory.geocode(JINNAN)).toEqual({
        ok: true,
        value: point(35.664, 139.699),
      });
    });

    it("TC-ports-placeDirectory-11 locates no unknown address", async () => {
      const directory = await setup.holdingAddresses({
        [JINNAN]: point(35.664, 139.699),
      });
      expect(
        await directory.geocode(address("存在しない県存在しない市")),
      ).toEqual({ ok: true, value: null });
    });

    it("TC-ports-placeDirectory-12 locates nothing when it cannot be reached", async () => {
      expect(await setup.unreachable().geocode(JINNAN)).toEqual(
        failure("DirectoryUnavailable"),
      );
    });

    it("TC-ports-placeDirectory-13 locates nothing when it refuses", async () => {
      expect(await setup.refusing().geocode(JINNAN)).toEqual(
        failure("DirectoryUnavailable"),
      );
    });

    it("TC-ports-placeDirectory-36 takes the ways to write an address for one", async () => {
      const L = point(43.0588, 141.3548);
      const directory = await setup.holdingAddresses({
        [address("北海道札幌市中央区南一条西二丁目3")]: L,
      });
      for (const typed of [
        "北海道札幌市中央区南1条西2丁目3",
        "札幌市中央区南1条西2-3",
        "北海道札幌市中央区南一条西二丁目3",
      ]) {
        expect(await directory.geocode(address(typed))).toEqual({
          ok: true,
          value: L,
        });
      }
    });

    it("TC-ports-placeDirectory-37 leaves out what follows the block", async () => {
      const L1 = point(26.2242, 127.6942);
      const directory = await setup.holdingAddresses({
        [address("沖縄県那覇市おもろまち四丁目1")]: L1,
        [address("沖縄県那覇市おもろまち四丁目12")]: point(26.2202, 127.6972),
      });
      for (const typed of [
        "那覇市おもろまち4丁目1 2F",
        "沖縄県那覇市おもろまち四丁目1 新都心ビル201号室",
      ]) {
        expect(await directory.geocode(address(typed))).toEqual({
          ok: true,
          value: L1,
        });
      }
    });

    it("TC-ports-placeDirectory-29 hints at no category for another kind", async () => {
      const P3 = matchOf("p3", "渋谷区役所", "東京都渋谷区宇田川町1-1", null);
      expect(await lookUp([P1, P3], { name: "渋谷区役所" })).toEqual({
        ok: true,
        value: P3,
      });
    });

    it("TC-ports-placeDirectory-14 finds areas and stations", async () => {
      const directory = await setup.holding([
        SHIBUYA_WARD,
        SHIBUYA_STATION,
        DAIKANYAMA,
      ]);
      const found = unwrap(await directory.searchLocations("渋谷", 10));
      expect(found).toHaveLength(2);
      expect(found).toEqual(
        expect.arrayContaining([SHIBUYA_WARD, SHIBUYA_STATION]),
      );
    });

    it("TC-ports-placeDirectory-15 finds nothing", async () => {
      const directory = await setup.holding([SHIBUYA_WARD]);
      expect(await directory.searchLocations("zzqqxx", 10)).toEqual({
        ok: true,
        value: [],
      });
    });

    it("TC-ports-placeDirectory-16 finds a single station", async () => {
      const directory = await setup.holding([SHIBUYA_WARD, DAIKANYAMA]);
      expect(await directory.searchLocations("代官山", 10)).toEqual({
        ok: true,
        value: [DAIKANYAMA],
      });
    });

    it("TC-ports-placeDirectory-17 finds as many as the limit", async () => {
      expect(await countOf(10, 10)).toBe(10);
    });

    it("TC-ports-placeDirectory-18 finds no more than the limit", async () => {
      expect(await countOf(11, 10)).toBe(10);
    });

    it("TC-ports-placeDirectory-19 finds no more than a lower limit", async () => {
      expect(await countOf(11, 5)).toBe(5);
    });

    it("TC-ports-placeDirectory-20 is unavailable when it cannot be reached", async () => {
      expect(await setup.unreachable().searchLocations("渋谷", 5)).toEqual(
        failure("DirectoryUnavailable"),
      );
    });

    it("TC-ports-placeDirectory-21 is unavailable when it refuses", async () => {
      expect(await setup.refusing().searchLocations("渋谷", 5)).toEqual(
        failure("DirectoryUnavailable"),
      );
    });

    it("TC-ports-placeDirectory-22 finds the places in the area", async () => {
      const outside = {
        ...matchOf("far", "Far", "東京都渋谷区広尾1-1-1", "cafe"),
        place: {
          address: address("東京都渋谷区広尾1-1-1"),
          location: point(35.646, 139.699),
        },
      };
      const places = inA1(3);
      const directory = await setup.holdingPlaces([outside, ...places]);
      const page = unwrap(await directory.searchArea(A1, null));
      expect(page.nextPageToken).toBeNull();
      expect(page.places).toHaveLength(3);
      expect(page.places).toEqual(expect.arrayContaining(places));
      for (const { place } of page.places) {
        expect(
          GeoPoint.distance(place.location, A1.center),
        ).toBeLessThanOrEqual(A1.radiusMeters);
      }
    });

    it.each([
      ["TC-ports-placeDirectory-23 finds no place in an empty area", 0],
      ["TC-ports-placeDirectory-24 finds the only place of an area", 1],
      ["TC-ports-placeDirectory-25 has no more after exactly one page", 20],
    ])("%s", async (_, count) => {
      const directory = await setup.holdingPlaces(inA1(count));
      const page = unwrap(await directory.searchArea(A1, null));
      expect(refsOf(page.places)).toEqual(refsOf(inA1(count)));
      expect(page.nextPageToken).toBeNull();
    });

    const firstOf21 = async () => {
      const directory = await setup.holdingPlaces(inA1(21));
      const page = unwrap(await directory.searchArea(A1, null));
      if (page.nextPageToken === null) throw new Error("There is no more");
      return { directory, places: page.places, token: page.nextPageToken };
    };

    it("TC-ports-placeDirectory-26 reads on after a page", async () => {
      const { directory, places, token } = await firstOf21();
      expect(places).toHaveLength(20);
      const next = unwrap(await directory.searchArea(A1, token));
      expect(next.places).toHaveLength(1);
      expect(next.nextPageToken).toBeNull();
      expect(refsOf([...places, ...next.places])).toEqual(refsOf(inA1(21)));
    });

    it("TC-ports-placeDirectory-27 searches no area when it cannot be reached", async () => {
      expect(await setup.unreachable().searchArea(A1, null)).toEqual(
        failure("DirectoryUnavailable"),
      );
    });

    it("TC-ports-placeDirectory-28 searches no area when it refuses", async () => {
      expect(await setup.refusing().searchArea(A1, null)).toEqual(
        failure("DirectoryUnavailable"),
      );
    });

    it("TC-ports-placeDirectory-31 takes a token for 5 minutes", async () => {
      const { directory, token } = await firstOf21();
      vi.useFakeTimers({
        toFake: ["Date"],
        now: Date.now() + 5 * 60 * 1000,
      });
      try {
        const next = unwrap(await directory.searchArea(A1, token));
        expect(next.places).toHaveLength(1);
        expect(next.nextPageToken).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });

    it("TC-ports-placeDirectory-32 is unavailable for an outdated token", async () => {
      const { directory, token } = await firstOf21();
      expect(await directory.searchArea(A1, setup.outdated(token))).toEqual(
        failure("DirectoryUnavailable"),
      );
    });

    const NEAR_KIYAMACHI = point(35.0091, 135.771);

    it("TC-ports-placeDirectory-33 names the nearest address", async () => {
      const directory = await setup.holdingAddresses({
        [address("京都府京都市中京区石屋町1")]: point(35.0101, 135.771),
        [address("京都府京都市中京区木屋町三条1-2")]: point(35.009, 135.771),
        [address("京都府京都市中京区中島町1")]: point(35.0091, 135.77),
      });
      const nearest = unwrap(await directory.addressNear(NEAR_KIYAMACHI));
      expect(nearest).toMatch(/^京都府京都市中京区木屋町三条/);
    });

    it("TC-ports-placeDirectory-34 names no address that is far", async () => {
      const directory = await setup.holdingAddresses({
        [JINNAN]: point(35.664, 139.699),
      });
      expect(await directory.addressNear(point(30, 145))).toEqual({
        ok: true,
        value: null,
      });
    });

    it.each([
      [998, JINNAN],
      [1002, null],
    ])("names an address %s m away as %s", async (meters, expected) => {
      const directory = await setup.holdingAddresses({
        [JINNAN]: point(35.664, 139.699),
      });
      const degrees = meters / 111_195;
      for (const near of [
        point(35.664 + degrees, 139.699),
        point(35.664 - degrees, 139.699),
        point(35.664, 139.699 + degrees / Math.cos((35.664 * Math.PI) / 180)),
        point(35.664, 139.699 - degrees / Math.cos((35.664 * Math.PI) / 180)),
      ]) {
        expect(await directory.addressNear(near)).toEqual({
          ok: true,
          value: expected,
        });
      }
    });

    it("TC-ports-placeDirectory-35 names no address when it cannot be reached", async () => {
      expect(await setup.unreachable().addressNear(NEAR_KIYAMACHI)).toEqual(
        failure("DirectoryUnavailable"),
      );
    });

    it("TC-ports-placeDirectory-30 refuses a limit over 10", async () => {
      const directory = await setup.holding([SHIBUYA_WARD]);
      await expect(directory.searchLocations("渋谷", 11)).rejects.toThrow();
    });

    it.each([0, 1.5])("refuses a limit of %s", async (limit) => {
      const directory = await setup.holding([SHIBUYA_WARD]);
      await expect(directory.searchLocations("渋谷", limit)).rejects.toThrow();
    });
  });
}
