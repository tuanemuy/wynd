import { crc32, deflateSync } from "node:zlib";
import decodeWebp, { init as initWebp } from "@jsquash/webp/decode.js";
import { ImageFormat } from "@repo/core/domain/store/valueObject";

/**
 * A decoded photo takes 4 bytes per pixel of the 128 MB of a Worker. The app
 * makes the photos of owners smaller than this before it sends them.
 */
const MAX_PIXELS = 12_000_000;

type Size = Readonly<{ width: number; height: number }>;

function jpegSize(view: DataView): Size | null {
  let offset = 2;
  while (offset + 9 <= view.byteLength) {
    if (view.getUint8(offset) !== 0xff) return null;
    const marker = view.getUint8(offset + 1);
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    // The frame headers are C0 to CF, but for the tables C4, C8 and CC.
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      ![0xc4, 0xc8, 0xcc].includes(marker)
    ) {
      return {
        width: view.getUint16(offset + 7),
        height: view.getUint16(offset + 5),
      };
    }
    offset += 2 + view.getUint16(offset + 2);
  }
  return null;
}

function webpSize(view: DataView): Size | null {
  if (view.byteLength < 30) return null;
  switch (view.getUint32(12)) {
    case 0x56503820: // "VP8 "
      return {
        width: view.getUint16(26, true) & 0x3fff,
        height: view.getUint16(28, true) & 0x3fff,
      };
    case 0x5650384c: {
      // "VP8L"
      const bits = view.getUint32(21, true);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >>> 14) & 0x3fff) + 1,
      };
    }
    case 0x56503858: // "VP8X"
      return {
        width: (view.getUint32(24, true) & 0xffffff) + 1,
        height: (view.getUint32(26, true) >>> 8) + 1,
      };
    default:
      return null;
  }
}

function sizeOf(bytes: Uint8Array, format: ImageFormat): Size | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  switch (format) {
    case "image/png":
      return view.byteLength < 24
        ? null
        : { width: view.getUint32(16), height: view.getUint32(20) };
    case "image/jpeg":
      return jpegSize(view);
    case "image/webp":
      return webpSize(view);
  }
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(data.length + 12);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, data.length);
  bytes.set(new TextEncoder().encode(type), 4);
  bytes.set(data, 8);
  view.setUint32(data.length + 8, crc32(bytes.subarray(4, data.length + 8)));
  return bytes;
}

function encodePng({
  data,
  width,
  height,
}: Size & Readonly<{ data: Uint8ClampedArray }>): Uint8Array {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([8, 6], 8);
  const stride = width * 4;
  const rows = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    rows.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  return Buffer.concat([
    Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 1 })),
    chunk("IEND", new Uint8Array()),
  ]);
}

/** The decoder makes its result with the constructor of the browsers. */
class DecodedImage {
  constructor(
    readonly data: Uint8ClampedArray,
    readonly width: number,
    readonly height: number,
  ) {}
}

const dataUrl = (type: ImageFormat, bytes: Uint8Array) =>
  `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;

/**
 * The photo as something resvg reads, which knows no WebP. `null` when it is
 * no photo. Damage within the data only shows when it is drawn.
 */
export async function photoUrl(
  photo: Uint8Array,
  webpDecoder: WebAssembly.Module,
): Promise<string | null> {
  const format = ImageFormat.detect(photo);
  const size = format && sizeOf(photo, format);
  if (!size || size.width * size.height > MAX_PIXELS) return null;
  if (format !== "image/webp") return dataUrl(format, photo);

  Object.assign(globalThis, {
    ImageData: globalThis.ImageData ?? DecodedImage,
  });
  try {
    // A new instance each time. One that is shared is awaited by a request
    // that did not start it, which the runtime does not allow.
    void initWebp(webpDecoder);
    const decoded = await decodeWebp(new Uint8Array(photo).buffer);
    return dataUrl("image/png", encodePng(decoded));
  } catch {
    return null;
  }
}
