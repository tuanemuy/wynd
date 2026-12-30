/// <reference path="./wawoff2.d.ts" />
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { decompress } from "wawoff2";
import type { FontPart } from "./fontFiles";

/** Of the texts in the preview images. */
const WEIGHT = 500;

/**
 * The first one that has a character draws it. Noto Sans SC also has the
 * traditional characters, and Noto Sans the accented and Cyrillic letters that
 * the ones before lack.
 */
const FAMILIES = [
  "noto-sans-jp",
  "noto-sans-sc",
  "noto-sans-kr",
  "noto-sans-thai",
  "noto-sans",
];

const { resolve } = createRequire(import.meta.url);
const styleOf = (family: string) =>
  resolve(`@fontsource/${family}/${WEIGHT}.css`);

function readParts(css: string): FontPart[] {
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

function toRanges(codes: readonly number[]): [number, number][] {
  const ranges: [number, number][] = [];
  for (const code of codes) {
    const last = ranges.at(-1);
    if (last?.[1] === code - 1) last[1] = code;
    else ranges.push([code, code]);
  }
  return ranges;
}

/**
 * Lists the parts of the fonts, each with what the ones before lack, and leaves
 * out those that have nothing more. For the build and the tests, on Node.
 */
export async function listFontParts(): Promise<FontPart[]> {
  const styles = await Promise.all(
    FAMILIES.map((family) => readFile(styleOf(family), "utf8")),
  );
  const known = new Set<number>();
  return styles.flatMap(readParts).flatMap(({ file, ranges }) => {
    const codes = ranges
      .flatMap(([first = 0, last = 0]) =>
        Array.from({ length: last - first + 1 }, (_, i) => first + i),
      )
      .filter((code) => !known.has(code));
    for (const code of codes) known.add(code);
    return codes.length === 0 ? [] : [{ file, ranges: toRanges(codes) }];
  });
}

/** Reads a part out of the compression that only browsers know. */
export async function readFontPart(file: string): Promise<Uint8Array> {
  const family = FAMILIES.find((name) => file.startsWith(name));
  if (!family) throw new Error(`No font has the part ${file}`);
  return decompress(
    await readFile(
      path.join(
        path.dirname(styleOf(family)),
        "files",
        file.replace(/\.ttf$/, ".woff2"),
      ),
    ),
  );
}
