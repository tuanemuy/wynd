/// <reference path="./wawoff2.d.ts" />
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { decompress } from "wawoff2";
import type { FontPart } from "./fontFiles";

/** Of the texts in the preview images. */
const WEIGHT = 500;

const directory = path.dirname(
  createRequire(import.meta.url).resolve(
    `@fontsource/noto-sans-jp/${WEIGHT}.css`,
  ),
);

/** Lists the parts of Noto Sans JP. For the build and the tests, on Node. */
export async function listFontParts(): Promise<FontPart[]> {
  const css = await readFile(path.join(directory, `${WEIGHT}.css`), "utf8");
  return css
    .split("@font-face")
    .slice(1)
    .map((rule) => {
      const file = rule.match(/files\/([^)"']+)\.woff2/)?.[1];
      const ranges = rule.match(/unicode-range:\s*([^;}]+)/)?.[1];
      if (!file || !ranges) throw new Error(`Unexpected style: ${rule}`);
      return {
        file: `${file}.ttf`,
        ranges: ranges.split(",").map((range) => {
          const [first = "", last = first] = range
            .trim()
            .replace("U+", "")
            .split("-");
          return [Number.parseInt(first, 16), Number.parseInt(last, 16)];
        }),
      };
    });
}

/** Reads a part out of the compression that only browsers know. */
export const readFontPart = async (file: string): Promise<Uint8Array> =>
  decompress(
    await readFile(
      path.join(directory, "files", file.replace(/\.ttf$/, ".woff2")),
    ),
  );
