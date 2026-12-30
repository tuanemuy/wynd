import { readFile } from "node:fs/promises";
import path from "node:path";
import { GeoPoint } from "@repo/core/domain/shared/geo";
import { StoreId } from "@repo/core/domain/shared/id";
import type { PreviewRenderer } from "@repo/core/domain/store/ports/previewRenderer";
import {
  Address,
  type ImageKey,
  type PreviewContent,
  StoreName,
} from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";

export const storeName = (text: string): StoreName => {
  const name = StoreName.parse(text);
  if (!name.ok || !name.value) throw new Error(`Not a name: ${text}`);
  return name.value;
};
export const storeAddress = (text: string): Address => {
  const address = Address.parse(text);
  if (!address.ok || !address.value) throw new Error(`Not an address: ${text}`);
  return address.value;
};
export const point = (lat: number, lng: number): GeoPoint => {
  const location = GeoPoint.create({ lat, lng });
  if (!location.ok) throw new Error("Not a location");
  return location.value;
};

export const CAFE_LUNA: PreviewContent = {
  storeId: StoreId.create("1"),
  revision: "r1",
  name: storeName("Cafe Luna"),
  category: "cafe",
  address: storeAddress("東京都渋谷区道玄坂1-2-3"),
  location: point(35.664, 139.699),
  photoKey: null,
};
export const OSAKA = point(34.6937, 135.5023);

export const WITH_PHOTO: PreviewContent = {
  ...CAFE_LUNA,
  revision: "r2",
  photoKey: "photo" as ImageKey,
};

export const readPhoto = async (format: "png" | "jpg" | "webp") =>
  new Uint8Array(
    await readFile(path.join(import.meta.dirname, `photo.${format}`)),
  );

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function expectImage(bytes: Uint8Array): void {
  expect([...bytes.subarray(0, 8)]).toEqual(PNG_SIGNATURE);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  expect([view.getUint32(16), view.getUint32(20)]).toEqual([1200, 630]);
}

const same = (a: Uint8Array, b: Uint8Array) => Buffer.compare(a, b) === 0;

export function previewRendererContract(
  name: string,
  createRenderer: () => PreviewRenderer,
): void {
  describe(`PreviewRenderer: ${name}`, () => {
    const { render } = createRenderer();

    it("TC-ports-previewRenderer-01 draws a PNG of 1200x630 without a photo", async () => {
      expectImage(await render(CAFE_LUNA, null));
    });

    it("TC-ports-previewRenderer-02 draws a PNG of 1200x630 with a photo", async () => {
      expectImage(await render(WITH_PHOTO, await readPhoto("png")));
    });

    it("TC-ports-previewRenderer-03 shows the photo", async () => {
      const [without, shown] = [
        await render(WITH_PHOTO, null),
        await render(WITH_PHOTO, await readPhoto("png")),
      ];
      expect(same(without, shown)).toBe(false);
    });

    it("TC-ports-previewRenderer-04 draws the same bytes again without a photo", async () => {
      const first = await render(CAFE_LUNA, null);
      expect(same(first, await render(CAFE_LUNA, null))).toBe(true);
    });

    it("TC-ports-previewRenderer-05 draws the same bytes again with a photo", async () => {
      const photo = await readPhoto("png");
      const first = await render(WITH_PHOTO, photo);
      expect(same(first, await render(WITH_PHOTO, photo))).toBe(true);
    });

    it.each([
      [
        "TC-ports-previewRenderer-06 shows the name",
        { name: storeName("Sol Books") },
      ],
      ["TC-ports-previewRenderer-07 shows the category", { category: "bar" }],
      ["TC-ports-previewRenderer-08 shows the location", { location: OSAKA }],
      [
        "TC-ports-previewRenderer-12 shows the area",
        { address: storeAddress("京都府京都市中京区木屋町三条1-2") },
      ],
    ] as const)("%s", async (_, change) => {
      const changed = { ...CAFE_LUNA, revision: "r3", ...change };
      const first = await render(CAFE_LUNA, null);
      expect(same(first, await render(changed, null))).toBe(false);
    });

    it.each([
      ["TC-ports-previewRenderer-09 reads a JPEG", "jpg"],
      ["TC-ports-previewRenderer-10 reads a WebP", "webp"],
    ] as const)("%s", async (_, format) => {
      const shown = await render(WITH_PHOTO, await readPhoto(format));
      expectImage(shown);
      expect(same(shown, await render(WITH_PHOTO, null))).toBe(false);
    });

    it("TC-ports-previewRenderer-11 leaves out what is no photo", async () => {
      const drawn = await render(
        WITH_PHOTO,
        new TextEncoder().encode("not a photo"),
      );
      expectImage(drawn);
      expect(same(drawn, await render(WITH_PHOTO, null))).toBe(true);
    });
  });
}
