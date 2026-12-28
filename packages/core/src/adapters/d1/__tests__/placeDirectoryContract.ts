import type {
  LocationCandidate,
  PlaceDirectory,
} from "@repo/core/domain/store/ports/placeDirectory";
import { describe, expect, it } from "vitest";
import { failure, point, unwrap } from "./fixtures";

type Setup = Readonly<{
  /** A directory that holds exactly these. */
  holding(locations: readonly LocationCandidate[]): Promise<PlaceDirectory>;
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

/** Every adapter of `PlaceDirectory` keeps this, and so do its fakes. */
export function describePlaceDirectory(name: string, setup: Setup): void {
  const countOf = async (stored: number, limit: number) => {
    const directory = await setup.holding([
      SHIBUYA_WARD,
      ...inShinjuku(stored),
    ]);
    return unwrap(await directory.searchLocations("新宿", limit)).length;
  };

  describe(`PlaceDirectory: ${name}`, () => {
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
