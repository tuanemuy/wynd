import { SystemError, SystemErrorCode } from "@repo/core/application/errors";
import { parse } from "opentype.js";
import { FONT_PARTS_FILE, type FontPart } from "./fontFiles";

/** Reads a part by its file, or the list of the parts by `FONT_PARTS_FILE`. */
export type ReadFont = (file: string) => Promise<Uint8Array>;

/** A text on a baseline that starts at (0, 0). */
export type Line = Readonly<{ path: string; width: number }>;

export type Typeface = Readonly<{
  measure(text: string, size: number, tracking?: number): number;
  line(text: string, size: number, tracking?: number): Line;
}>;

/** Joiners, and selectors of a variant. They have no shape of their own. */
const SHAPELESS = /[\p{Default_Ignorable_Code_Point}\p{Cc}]/u;

const EMOJI =
  /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}]/u;

export const charactersOf = (text: string): string[] =>
  [...text.normalize("NFC")].filter((character) => !SHAPELESS.test(character));

async function read<T>(
  file: string,
  readFont: ReadFont,
  parseFile: (bytes: Uint8Array<ArrayBuffer>) => T,
): Promise<T> {
  try {
    return parseFile(new Uint8Array(await readFont(file)));
  } catch (error) {
    throw new SystemError(
      SystemErrorCode.FontStorageError,
      `Failed to read the font ${file}`,
      error,
    );
  }
}

/**
 * Loads what the texts need of Noto Sans JP, which is split in parts of a few
 * characters each. Of what the font lacks, an emoji is left out, and any other
 * character is drawn as an empty box.
 */
export async function loadTypeface(
  texts: readonly string[],
  readFont: ReadFont,
): Promise<Typeface> {
  const parts = await read(
    FONT_PARTS_FILE,
    readFont,
    (bytes) => JSON.parse(new TextDecoder().decode(bytes)) as FontPart[],
  );
  const partOf = (character: string) => {
    const code = character.codePointAt(0) ?? 0;
    return parts.find(({ ranges }) =>
      ranges.some(([first = 0, last = 0]) => first <= code && code <= last),
    )?.file;
  };
  const fallback = partOf(" ");
  const files = new Map(
    [...new Set(texts.flatMap(charactersOf))].map((character) => [
      character,
      partOf(character) ?? fallback ?? "",
    ]),
  );
  const fonts = new Map(
    await Promise.all(
      [...new Set(files.values())].map(
        async (file) =>
          [
            file,
            await read(file, readFont, ({ buffer }) => parse(buffer)),
          ] as const,
      ),
    ),
  );
  const glyphOf = (character: string) => {
    const font = fonts.get(files.get(character) ?? "");
    if (!font) throw new Error(`The text with "${character}" was not loaded`);
    const glyph = font.charToGlyph(character);
    if (glyph.index === 0 && EMOJI.test(character)) return null;
    return { glyph, em: (glyph.advanceWidth ?? 0) / font.unitsPerEm };
  };

  const measure = (text: string, size: number, tracking = 0) =>
    charactersOf(text).reduce((width, character) => {
      const found = glyphOf(character);
      return found ? width + found.em * size + tracking : width;
    }, 0);
  return {
    measure,
    line: (text, size, tracking = 0) => {
      let x = 0;
      let path = "";
      for (const character of charactersOf(text)) {
        const found = glyphOf(character);
        if (!found) continue;
        path += found.glyph.getPath(x, 0, size).toPathData(1);
        x += found.em * size + tracking;
      }
      return { path, width: x };
    },
  };
}

/** What Japanese does not start a line with. */
const NOT_FIRST =
  /^[、。，．・：；！？!?,.:;ー〜～々ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ)\]}）］｝」』】〉》”’]/u;
const WORDS = /[\p{Script=Latin}\p{N}\p{M}'’&.,:;!?()-]+|\s+|./gu;

/** Cuts a text with "…" where it is too long. */
export function cutToWidth(
  text: string,
  width: number,
  measure: (text: string) => number,
): string {
  if (measure(text) <= width) return text;
  const characters = [...text];
  const cut = () => `${characters.join("").trimEnd()}…`;
  while (characters.length > 0 && measure(cut()) > width) characters.pop();
  return cut();
}

/**
 * Breaks a text in two lines, the second one cut with "…" where it is too long.
 */
export function breakInTwo(
  text: string,
  width: number,
  measure: (text: string) => number,
): readonly string[] {
  const cut = (line: string) => cutToWidth(line, width, measure);
  if (measure(text) <= width) return [text];

  const parts = text.match(WORDS) ?? [];
  let count = 0;
  while (
    count < parts.length &&
    measure(
      parts
        .slice(0, count + 1)
        .join("")
        .trimEnd(),
    ) <= width
  ) {
    count += 1;
  }
  while (count > 1 && NOT_FIRST.test(parts[count] ?? "")) count -= 1;
  if (count === 0) {
    // A single word that is longer than the line.
    const characters = [...text];
    let end = characters.length;
    while (end > 1 && measure(characters.slice(0, end).join("")) > width) {
      end -= 1;
    }
    return [
      characters.slice(0, end).join(""),
      cut(characters.slice(end).join("").trimStart()),
    ];
  }
  return [
    parts.slice(0, count).join("").trimEnd(),
    cut(parts.slice(count).join("").trimStart()),
  ];
}
