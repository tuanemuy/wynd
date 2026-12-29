import { describe, expect, it } from "vitest";
import { createSampleMap } from "../../map/sampleMap";
import { photoUrl } from "../photo";
import { createPreviewRenderer } from "../previewRenderer";
import { ENGINES, mapOf, readFont } from "./engines";
import { CAFE_LUNA, readPhoto, WITH_PHOTO } from "./previewRendererContract";

const FORMATS = ["png", "jpg", "webp"] as const;

/** Writes the width and the height where each format has them. */
const RESIZE = {
  png: (view: DataView, side: number) => {
    view.setUint32(16, side);
    view.setUint32(20, side);
  },
  jpg: (view: DataView, side: number) => {
    let offset = 2;
    while (view.getUint8(offset + 1) !== 0xc0) {
      offset += 2 + view.getUint16(offset + 2);
    }
    view.setUint16(offset + 5, side);
    view.setUint16(offset + 7, side);
  },
  webp: (view: DataView, side: number) => {
    view.setUint16(26, side, true);
    view.setUint16(28, side, true);
  },
};

describe("photoUrl", () => {
  it.each(
    FORMATS,
  )("does not decode a %s that would fill the memory", async (format) => {
    const photo = await readPhoto(format);
    expect(await photoUrl(photo, ENGINES.webpDecoder)).not.toBeNull();
    RESIZE[format](new DataView(photo.buffer), 12_000);
    expect(await photoUrl(photo, ENGINES.webpDecoder)).toBeNull();
  });

  it.each(FORMATS)("gives up on the first bytes of a %s", async (format) => {
    const photo = (await readPhoto(format)).slice(0, 14);
    expect(await photoUrl(photo, ENGINES.webpDecoder)).toBeNull();
  });
});

it("draws no photo when its data is damaged", async () => {
  const { render } = createPreviewRenderer(
    mapOf(createSampleMap([CAFE_LUNA.location])),
    readFont,
    ENGINES,
  );
  const photo = await readPhoto("png");
  photo.fill(0, 60);
  const [damaged, without] = [
    await render(WITH_PHOTO, photo),
    await render(WITH_PHOTO, null),
  ];
  expect(Buffer.compare(damaged, without)).toBe(0);
});
