import type { GeoPoint } from "@repo/core/domain/shared/geo";
import type {
  LocationCandidate,
  PlaceDirectory,
  PlaceHint,
  PlaceMatch,
} from "@repo/core/domain/store/ports/placeDirectory";
import { Address, type Category } from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";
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
