import { createFakePreviewRenderer } from "@repo/core/application/__tests__/previewRenderer";
import type { PreviewContent } from "@repo/core/domain/store/valueObject";
import { MAP_COLORS } from "@repo/core/look";
import { Resvg } from "@resvg/resvg-wasm";
import { describe, expect, it } from "vitest";
import { createSampleMap } from "../../map/sampleMap";
import { createPreviewRenderer } from "../previewRenderer";
import { ENGINES, mapOf, readFont } from "./engines";
import {
  CAFE_LUNA,
  OSAKA,
  previewRendererContract,
  storeAddress,
  storeName,
} from "./previewRendererContract";

const map = mapOf(createSampleMap([CAFE_LUNA.location, OSAKA]));

previewRendererContract("resvg", () =>
  createPreviewRenderer(map, readFont, ENGINES),
);
previewRendererContract("fake", createFakePreviewRenderer);

type Region = Readonly<{ x: number; y: number; width: number; height: number }>;

/** How many pixels of an image have a color, within a region of it. */
function countOf(
  png: Uint8Array,
  { x, y, width, height }: Region,
  color: string,
): number {
  const url = `data:image/png;base64,${Buffer.from(png).toString("base64")}`;
  const { pixels } = new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><image x="${-x}" y="${-y}" width="1200" height="630" href="${url}"/></svg>`,
  ).render();
  let count = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const shown = Buffer.from(pixels.subarray(i, i + 3)).toString("hex");
    if (`#${shown}` === color) count += 1;
  }
  return count;
}

describe("what the image shows", () => {
  const INK = "#0a0909";
  const draw = (change: Partial<PreviewContent> = {}) =>
    createPreviewRenderer(map, readFont, ENGINES).render(
      { ...CAFE_LUNA, ...change },
      null,
    );

  it("has the mark of wynd", async () => {
    const mark = { x: 975, y: 430, width: 170, height: 68 };
    expect(countOf(await draw(), mark, INK)).toBeGreaterThan(1500);
  });

  it("tells whose map it is", async () => {
    const credit = { x: 1050, y: 345, width: 150, height: 22 };
    const count = countOf(await draw(), credit, MAP_COLORS.label);
    expect(count).toBeGreaterThan(100);
  });

  it("has the icon of the category on a tile over the store", async () => {
    const image = await draw();
    const tile = { x: 775, y: 130, width: 109, height: 109 };
    expect(countOf(image, tile, INK)).toBeGreaterThan(300);
    expect(countOf(image, tile, "#ffffff")).toBeGreaterThan(9000);
  });

  it.each([
    ["one line of a short name", "喫茶 水音", false],
    [
      "two lines of a long one",
      "京都木屋町三条下る珈琲とレコードと活版印刷の店",
      true,
    ],
  ])("has %s", async (_, name, broken) => {
    const image = await draw({ name: storeName(name) });
    const inkAt = (y: number) =>
      countOf(image, { x: 55, y, width: 865, height: 20 }, INK) > 100;
    expect([inkAt(400), inkAt(460)]).toEqual([broken, true]);
  });

  it("has two names apart that are written in Hangul", async () => {
    const [diner, cafe] = await Promise.all(
      ["식당", "카페"].map((name) => draw({ name: storeName(name) })),
    );
    expect(diner).not.toEqual(cafe);
  });
});

it("cuts an area that is too long", async () => {
  const renderer = createPreviewRenderer(map, readFont, ENGINES);
  // The last character would reach past the margin, but not out of the image.
  const long = "京都府京都市中京区東洞院通三条下る三文字";
  const [first, second, short] = await Promise.all(
    [`${long}町`, `${long}村`, "京都府京都市中京区三文字"].map((address) =>
      renderer.render({ ...CAFE_LUNA, address: storeAddress(address) }, null),
    ),
  );
  expect(second).toEqual(first);
  expect(short).not.toEqual(first);
});
