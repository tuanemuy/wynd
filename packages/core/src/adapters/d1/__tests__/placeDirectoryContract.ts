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
  kind: "municipality",
  area: "東京都",
  location: point(35.664, 139.6982),
  radiusMeters: 2456,
};
const SHIBUYA_STATION: LocationCandidate = {
  label: "渋谷駅",
  kind: "station",
  area: "東京都渋谷区",
  location: point(35.658, 139.7016),
  radiusMeters: 1000,
};
const DAIKANYAMA: LocationCandidate = {
  label: "代官山駅",
  kind: "station",
  area: "東京都渋谷区",
  location: point(35.648, 139.7032),
  radiusMeters: 1000,
};

const inShinjuku = (count: number): LocationCandidate[] =>
  Array.from({ length: count }, (_, i) => ({
    label: `新宿${i + 1}丁目`,
    kind: "area",
    area: "東京都新宿区",
    location: point(35.69, 139.7 + i / 1000),
    radiusMeters: 1000,
  }));

const TAKASAKI = point(36.3216, 139.0124);
const OSAKA = point(34.7024, 135.4959);
const located = (
  kind: LocationCandidate["kind"],
  area: string,
  label: string,
  location: GeoPoint,
): LocationCandidate => ({ kind, area, label, location, radiusMeters: 1000 });
/** `meters` to the north of Takasaki, give or take a few. */
const north = (meters: number) =>
  point(TAKASAKI.lat + meters / 111_195, TAKASAKI.lng);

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
    return unwrap(await directory.searchLocations("新宿", null, limit)).length;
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
      const found = unwrap(await directory.searchLocations("渋谷", null, 10));
      expect(found).toHaveLength(2);
      expect(found).toEqual(
        expect.arrayContaining([SHIBUYA_WARD, SHIBUYA_STATION]),
      );
    });

    it("TC-ports-placeDirectory-15 finds nothing", async () => {
      const directory = await setup.holding([SHIBUYA_WARD]);
      expect(await directory.searchLocations("zzqqxx", null, 10)).toEqual({
        ok: true,
        value: [],
      });
    });

    it("TC-ports-placeDirectory-16 finds a single station", async () => {
      const directory = await setup.holding([SHIBUYA_WARD, DAIKANYAMA]);
      expect(await directory.searchLocations("代官山", null, 10)).toEqual({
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
      expect(
        await setup.unreachable().searchLocations("渋谷", null, 5),
      ).toEqual(failure("DirectoryUnavailable"));
    });

    it("TC-ports-placeDirectory-21 is unavailable when it refuses", async () => {
      expect(await setup.refusing().searchLocations("渋谷", null, 5)).toEqual(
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
      await expect(
        directory.searchLocations("渋谷", null, 11),
      ).rejects.toThrow();
    });

    const found = async (
      locations: readonly LocationCandidate[],
      query: string,
      near: GeoPoint | null = null,
    ) => {
      const directory = await setup.holding(locations);
      return unwrap(await directory.searchLocations(query, near, 10)).map(
        ({ area, label }) => `${area}${label}`,
      );
    };
    const HONCHO = ["群馬県高崎市", "大阪府大阪市"].map((area) =>
      located("area", area, "本町", area.includes("高崎") ? TAKASAKI : OSAKA),
    );

    it("TC-ports-placeDirectory-38 puts the one that is the query first, then those that start with it", async () => {
      const at = (label: string) =>
        located("area", "京都府京都市", label, TAKASAKI);
      expect(
        await found([at("東町三条"), at("三条通"), at("三条")], "三条"),
      ).toEqual([
        "京都府京都市三条",
        "京都府京都市三条通",
        "京都府京都市東町三条",
      ]);
    });

    it("TC-ports-placeDirectory-39 takes a name without its last part for the same", async () => {
      const locations = [
        located("area", "千葉県佐倉市", "高崎", TAKASAKI),
        located("station", "群馬県高崎市", "高崎駅", TAKASAKI),
        located("municipality", "群馬県", "高崎市", TAKASAKI),
        located("area", "愛知県豊田市", "高崎町", TAKASAKI),
      ];
      expect(await found(locations, "高崎", TAKASAKI)).toEqual([
        "群馬県高崎市",
        "群馬県高崎市高崎駅",
        "千葉県佐倉市高崎",
        "愛知県豊田市高崎町",
      ]);
    });

    it("TC-ports-placeDirectory-40 orders by what is near and by the kind", async () => {
      const locations = [
        located("area", "遠", "本町", north(30_100)),
        located("station", "遠", "本町駅", north(30_050)),
        located("area", "近", "本町", north(29_950)),
        located("area", "隣", "本町", TAKASAKI),
        located("station", "並", "本町駅", north(29_940)),
        located("station", "近", "本町駅", north(29_900)),
        located("municipality", "遠", "本町市", OSAKA),
        located("municipality", "近", "本町市", north(29_800)),
        located("prefecture", "", "本町県", TAKASAKI),
      ];
      expect(await found(locations, "本町", TAKASAKI)).toEqual([
        "本町県",
        "近本町市",
        "近本町駅",
        "並本町駅",
        "隣本町",
        "近本町",
        "遠本町市",
        "遠本町駅",
        "遠本町",
      ]);
    });

    it("TC-ports-placeDirectory-41 takes turns with what is far away", async () => {
      const locations = [
        located("area", "遠", "本町", north(50_000)),
        located("municipality", "三", "本町市", north(90_000)),
        located("municipality", "二", "本町市", north(80_000)),
        located("municipality", "一", "本町市", north(70_000)),
        located("station", "二", "本町駅", north(60_000)),
        located("station", "一", "本町駅", north(40_000)),
        located("area", "近", "本町", TAKASAKI),
      ];
      expect(await found(locations, "本町", TAKASAKI)).toEqual([
        "一本町市",
        "一本町駅",
        "近本町",
        "二本町市",
        "二本町駅",
        "三本町市",
        "遠本町",
      ]);
      expect(await found(locations, "本町")).toEqual([
        "三本町市",
        "二本町駅",
        "二本町市",
        "一本町駅",
        "一本町市",
        "遠本町",
        "近本町",
      ]);
    });

    it("TC-ports-placeDirectory-59 puts the nearest of each larger kind before the near towns", async () => {
      const locations = [
        located("area", "近", "福岡", TAKASAKI),
        located("station", "一", "福岡駅", north(40_000)),
        located("station", "二", "福岡駅", north(50_000)),
        located("prefecture", "", "福岡県", north(60_000)),
        located("municipality", "一", "福岡市", north(70_000)),
        located("municipality", "二", "福岡町", north(80_000)),
        located("station", "三", "福岡前駅", north(1000)),
      ];
      expect(await found(locations, "福岡", TAKASAKI)).toEqual([
        "福岡県",
        "一福岡市",
        "一福岡駅",
        "近福岡",
        "二福岡駅",
        "二福岡町",
        "三福岡前駅",
      ]);
    });

    it("TC-ports-placeDirectory-61 puts the near towns before a station far away where a municipality is near", async () => {
      const locations = [
        located("station", "遠", "緑駅", north(40_000)),
        located("municipality", "近", "緑区", north(1000)),
        located("area", "近", "緑", TAKASAKI),
      ];
      expect(await found(locations, "緑", TAKASAKI)).toEqual([
        "近緑区",
        "近緑",
        "遠緑駅",
      ]);
    });

    it("TC-ports-placeDirectory-62 puts the near towns before a station far away where a station is near", async () => {
      const locations = [
        located("station", "遠", "旭駅", north(40_000)),
        located("municipality", "遠", "旭市", north(40_000)),
        located("station", "近", "旭駅", north(1000)),
        located("area", "近", "旭", TAKASAKI),
      ];
      expect(await found(locations, "旭", TAKASAKI)).toEqual([
        "近旭駅",
        "遠旭市",
        "近旭",
        "遠旭駅",
      ]);
    });

    it("TC-ports-placeDirectory-60 puts the near towns before a station far away alone", async () => {
      const locations = [
        located("station", "遠", "本町駅", north(40_000)),
        located("municipality", "遠", "本町台市", north(40_000)),
        located("area", "近", "本町", TAKASAKI),
      ];
      expect(await found(locations, "本町", TAKASAKI)).toEqual([
        "近本町",
        "遠本町駅",
        "遠本町台市",
      ]);
    });

    it("TC-ports-placeDirectory-47 counts what is far away apart from what is near", async () => {
      const locations = [
        located("municipality", "遠", "日野町", north(50_000)),
        located("municipality", "先", "日野町", north(70_000)),
        located("station", "遠", "日野駅", north(40_000)),
        located("station", "先", "日野駅", north(60_000)),
        located("municipality", "近", "日野郡", north(1000)),
        located("municipality", "近", "日野町", TAKASAKI),
      ];
      expect(await found(locations, "日野", TAKASAKI)).toEqual([
        "近日野町",
        "近日野郡",
        "遠日野町",
        "遠日野駅",
        "先日野町",
        "先日野駅",
      ]);
    });

    it.each([
      "高崎 本町",
      "本町　高崎市",
      "群馬 高崎 本町",
      "群馬高崎 本町",
    ])("TC-ports-placeDirectory-42 finds what every part of %j fits", async (query) => {
      expect(await found(HONCHO, query)).toEqual(["群馬県高崎市本町"]);
    });

    it("TC-ports-placeDirectory-43 does not list what is only in a place of the name", async () => {
      const CITY = located("municipality", "群馬県", "高崎市", TAKASAKI);
      expect(await found([...HONCHO, CITY], "高崎市")).toEqual([
        "群馬県高崎市",
      ]);
      expect(await found(HONCHO, "群馬県 高崎市")).toEqual([]);
    });

    it.each([
      ["高崎市本町", ["本町", "本町通"]],
      ["群馬県高崎市本町", ["本町", "本町通"]],
      ["高崎本町", ["本町"]],
      ["群馬高崎市本町", ["本町"]],
      ["群馬高崎本町", ["本町"]],
      ["群馬高崎本", []],
    ])("TC-ports-placeDirectory-44 finds %j, written as in an address", async (query, expected) => {
      const other = located("area", "群馬県高崎市", "本町通", TAKASAKI);
      expect(await found([other, ...HONCHO], query)).toEqual(
        expected.map((label) => `群馬県高崎市${label}`),
      );
    });

    it("TC-ports-placeDirectory-46 finds an address with and without the district", async () => {
      const area = "長野県北佐久郡";
      const locations = [
        located("municipality", area, "軽井沢町", TAKASAKI),
        located("area", `${area}軽井沢町`, "長倉", TAKASAKI),
      ];
      for (const start of ["長野県北佐久郡", "長野県"]) {
        expect(await found(locations, `${start}軽井沢町`)).toEqual([
          "長野県北佐久郡軽井沢町",
        ]);
        for (const space of ["", " "]) {
          expect(
            await found(locations, `${start}軽井沢町${space}長倉`),
          ).toEqual(["長野県北佐久郡軽井沢町長倉"]);
        }
      }
    });

    it("TC-ports-placeDirectory-48 finds an address whose start is in the name of the district", async () => {
      const area = "群馬県北群馬郡";
      const locations = [
        located("municipality", area, "吉岡町", TAKASAKI),
        located("area", `${area}吉岡町`, "漆原", TAKASAKI),
      ];
      for (const query of ["群馬吉岡町", "群馬県吉岡町"]) {
        expect(await found(locations, query)).toEqual([`${area}吉岡町`]);
        expect(await found(locations, `${query}漆原`)).toEqual([
          `${area}吉岡町漆原`,
        ]);
      }
      expect(await found(locations, "北群馬吉岡町")).toEqual([]);
    });

    it("TC-ports-placeDirectory-49 finds a town with and without 大字 or 字", async () => {
      const KARUIZAWA = "長野県北佐久郡軽井沢町";
      const locations = [
        located("area", KARUIZAWA, "長倉山", TAKASAKI),
        located("area", KARUIZAWA, "大字長倉", TAKASAKI),
        located("area", "北海道川上郡弟子屈町", "字熊牛原野", TAKASAKI),
        located("area", "愛知県名古屋市", "天白町大字植田", TAKASAKI),
      ];
      for (const start of ["長野県軽井沢町", "軽井沢町", "軽井沢町 ", ""]) {
        for (const town of ["長倉", "大字長倉"]) {
          expect(await found(locations, `${start}${town}`)).toEqual([
            `${KARUIZAWA}大字長倉`,
            `${KARUIZAWA}長倉山`,
          ]);
        }
      }
      for (const query of [
        "弟子屈町熊牛原野",
        "弟子屈町字熊牛原野",
        "字熊牛原野",
        "熊牛原野",
      ]) {
        expect(await found(locations, query)).toEqual([
          "北海道川上郡弟子屈町字熊牛原野",
        ]);
      }
      expect(await found(locations, "弟子屈町字")).toHaveLength(1);
      for (const query of ["名古屋市天白町植田", "天白町大字植田"]) {
        expect(await found(locations, query)).toEqual([
          "愛知県名古屋市天白町大字植田",
        ]);
      }
      expect(await found(locations, "長倉 大字")).toEqual([
        `${KARUIZAWA}大字長倉`,
        `${KARUIZAWA}長倉山`,
      ]);
      expect(await found(locations, "大字")).toEqual([]);
    });

    it("TC-ports-placeDirectory-51 takes 字 in a name for a part of it", async () => {
      const locations = [located("area", "京都府京都市", "大文字町", TAKASAKI)];
      expect(await found(locations, "文字町")).toEqual([
        "京都府京都市大文字町",
      ]);
      expect(await found(locations, "大文町")).toEqual([]);
    });

    it("TC-ports-placeDirectory-52 looks for a near municipality among equal fits", async () => {
      const locations = [
        located("municipality", "近", "三島台町", TAKASAKI),
        located("area", "近", "三島", TAKASAKI),
        located("municipality", "遠", "三島市", OSAKA),
      ];
      expect(await found(locations, "三島", TAKASAKI)).toEqual([
        "遠三島市",
        "近三島",
        "近三島台町",
      ]);
    });

    it.each([
      "尼崎市尼崎駅",
      "兵庫県尼崎駅",
      "兵庫尼崎市尼崎駅",
      "兵庫県尼崎市潮江尼崎駅",
    ])("TC-ports-placeDirectory-50 finds %j, a station in an address", async (query) => {
      const locations = [
        located("station", "兵庫県尼崎市潮江", "尼崎駅", TAKASAKI),
        located("area", "兵庫県尼崎市", "尼崎駅前", TAKASAKI),
      ];
      const [first] = await found(locations, query);
      expect(first).toBe("兵庫県尼崎市潮江尼崎駅");
    });

    it.each([
      "長野県北佐久郡軽井沢町軽井沢駅",
      "長野県軽井沢町軽井沢駅",
      "長野県軽井沢駅",
    ])("TC-ports-placeDirectory-54 finds %j, a station in a district", async (query) => {
      const area = "長野県北佐久郡軽井沢町";
      const locations = [located("station", area, "軽井沢駅", TAKASAKI)];
      expect(await found(locations, query)).toEqual([`${area}軽井沢駅`]);
    });

    it.each([
      ["京都 本町", "京都府亀岡市本町"],
      ["千葉市 本町", "千葉県千葉市本町"],
      ["津市 本町", "三重県津市本町"],
    ])("TC-ports-placeDirectory-55 finds %j only in a place of that whole name", async (query, expected) => {
      const areas = [
        "東京都中野区",
        "京都府亀岡市",
        "千葉県市原市",
        "千葉県千葉市",
        "滋賀県大津市",
        "三重県津市",
      ];
      const locations = areas.map((area) =>
        located("area", area, "本町", TAKASAKI),
      );
      expect(await found(locations, query)).toEqual([expected]);
    });

    it("TC-ports-placeDirectory-56 does not take the end of a part from the name after it", async () => {
      const locations = [
        located("station", "岡山県新見市", "市岡駅", TAKASAKI),
        located("station", "岡山県岡山市", "岡山駅", TAKASAKI),
        located("municipality", "岡山県", "市原市", TAKASAKI),
        located("municipality", "岡山県", "岡山市", TAKASAKI),
      ];
      expect(await found(locations, "岡山市")).toEqual(["岡山県岡山市"]);
      expect(await found(locations, "岡山市 駅")).toEqual([
        "岡山県岡山市岡山駅",
      ]);
      expect(await found(locations, "岡山市岡駅")).toEqual([
        "岡山県新見市市岡駅",
      ]);
    });

    it.each([
      ["鎌ヶ谷市 本町", "千葉県鎌ケ谷市本町"],
      ["千葉県鎌ヶ谷市本町", "千葉県鎌ケ谷市本町"],
      ["市ヶ谷", "東京都千代田区市ケ谷駅"],
      ["茅ケ崎駅", "神奈川県茅ヶ崎市茅ヶ崎駅"],
      ["茅ケ崎市 駅", "神奈川県茅ヶ崎市茅ヶ崎駅"],
    ])("TC-ports-placeDirectory-57 finds %j, written with the other ke", async (query, expected) => {
      const locations = [
        located("area", "千葉県鎌ケ谷市", "本町", TAKASAKI),
        located("station", "東京都千代田区", "市ケ谷駅", TAKASAKI),
        located("station", "神奈川県茅ヶ崎市", "茅ヶ崎駅", TAKASAKI),
      ];
      expect(await found(locations, query)).toEqual([expected]);
    });

    it.each([
      ["横浜市中区本牧元町", "神奈川県横浜市中区本牧元町"],
      ["横浜市中区 本牧元町", "神奈川県横浜市中区本牧元町"],
      ["神奈川県横浜市本牧元町", "神奈川県横浜市中区本牧元町"],
      ["横浜市西区 横浜駅", "神奈川県横浜市西区横浜駅"],
      ["横浜市西区", "神奈川県横浜市西区"],
      ["横浜西区", "神奈川県横浜市西区"],
      ["東京都本町", undefined],
    ])("TC-ports-placeDirectory-58 finds %j, where a ward is in a city", async (query, expected) => {
      const locations = [
        located("municipality", "神奈川県横浜市", "西区", TAKASAKI),
        located("station", "神奈川県横浜市西区", "横浜駅", TAKASAKI),
        located("area", "神奈川県横浜市中区", "本牧元町", TAKASAKI),
        located("area", "東京都中央区", "本町", TAKASAKI),
      ];
      expect(await found(locations, query)).toEqual(expected ? [expected] : []);
    });

    it("TC-ports-placeDirectory-53 does not find a town in an address without the municipality", async () => {
      expect(await found(HONCHO, "群馬県本町")).toEqual([]);
    });

    it("TC-ports-placeDirectory-45 does not take a part of a name for an address", async () => {
      const FUCHU = located("municipality", "東京都", "府中市", TAKASAKI);
      expect(await found([FUCHU], "京都府")).toEqual([]);
      expect(await found([FUCHU], "東京都府中")).toEqual(["東京都府中市"]);
      expect(await found([FUCHU], "東京府中")).toEqual(["東京都府中市"]);
    });

    it.each([0, 1.5])("refuses a limit of %s", async (limit) => {
      const directory = await setup.holding([SHIBUYA_WARD]);
      await expect(
        directory.searchLocations("渋谷", null, limit),
      ).rejects.toThrow();
    });
  });
}
