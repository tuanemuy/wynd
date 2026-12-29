import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import type { MapArchive } from "@repo/core/application/ports/mapArchive";
import { FONT_PARTS_FILE } from "../fontFiles";
import { listFontParts, readFontPart } from "../fontParts";
import type { ReadFont } from "../text";

const { resolve } = createRequire(import.meta.url);

const compile = async (file: string) =>
  WebAssembly.compile(await readFile(resolve(file)));

export const ENGINES = {
  resvg: await compile("@resvg/resvg-wasm/index_bg.wasm"),
  webpDecoder: await compile("@jsquash/webp/codec/dec/webp_dec.wasm"),
};

export const readFont: ReadFont = async (file) =>
  file === FONT_PARTS_FILE
    ? new TextEncoder().encode(JSON.stringify(await listFontParts()))
    : readFontPart(file);

export const mapOf = (archive: Uint8Array): MapArchive => ({
  read: async (range) => {
    const { offset, length } = range ?? { offset: 0, length: archive.length };
    const part = archive.slice(offset, offset + length);
    return {
      kind: "Part",
      body: new Blob([part]).stream(),
      range: { offset, length: part.length },
      size: archive.length,
      etag: '"map"',
    };
  },
});
