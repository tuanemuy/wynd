import { createFakePreviewRenderer } from "@repo/core/application/__tests__/previewRenderer";
import { expect, it } from "vitest";
import { createSampleMap } from "../../map/sampleMap";
import { createPreviewRenderer } from "../previewRenderer";
import { ENGINES, mapOf, readFont } from "./engines";
import {
  CAFE_LUNA,
  OSAKA,
  previewRendererContract,
  storeAddress,
} from "./previewRendererContract";

const map = mapOf(createSampleMap([CAFE_LUNA.location, OSAKA]));

previewRendererContract("resvg", () =>
  createPreviewRenderer(map, readFont, ENGINES),
);
previewRendererContract("fake", createFakePreviewRenderer);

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
