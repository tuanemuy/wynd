import { createHash } from "node:crypto";
import { crc32, deflateSync } from "node:zlib";
import type { PreviewRenderer } from "@repo/core/domain/store/ports/previewRenderer";
import { ImageFormat } from "@repo/core/domain/store/valueObject";

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]);
  const edge = Buffer.alloc(8);
  edge.writeUInt32BE(data.length);
  edge.writeUInt32BE(crc32(body), 4);
  return Buffer.concat([edge.subarray(0, 4), body, edge.subarray(4)]);
}

/** Draws one color, which stands for all that the image would show. */
export function createFakePreviewRenderer(): PreviewRenderer {
  return {
    render: async ({ name, category, address, location, photoKey }, photo) => {
      const shown = createHash("sha256").update(
        JSON.stringify([name, category, address, location, photoKey]),
      );
      if (photo && ImageFormat.detect(photo)) shown.update(photo);
      const header = Buffer.alloc(13);
      header.writeUInt32BE(1200, 0);
      header.writeUInt32BE(630, 4);
      header.set([8, 3], 8);
      return new Uint8Array(
        Buffer.concat([
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
          chunk("IHDR", header),
          chunk("PLTE", shown.digest().subarray(0, 3)),
          chunk("IDAT", deflateSync(new Uint8Array(1201 * 630))),
          chunk("IEND", new Uint8Array()),
        ]),
      );
    },
  };
}
