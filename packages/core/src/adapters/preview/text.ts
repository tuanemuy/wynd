import { SystemError, SystemErrorCode } from "@repo/core/application/errors";
import { type Font, parse } from "opentype.js";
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

type Glyph = Readonly<{
  em: number;
  draw: (x: number, size: number) => string;
}>;

const BLANK = /\p{Z}/u;

/** Stands for a character that no font has. The parts of a font lack theirs. */
const BOX: Glyph = {
  em: 1,
  draw: (x, size) => {
    const at = (left: number, bottom: number) =>
      `${(x + left * size).toFixed(1)} ${(-bottom * size).toFixed(1)}`;
    const outside = `M${at(0.1, -0.06)}L${at(0.9, -0.06)}L${at(0.9, 0.8)}L${at(0.1, 0.8)}Z`;
    // The other way around, so that it stays empty.
    const inside = `M${at(0.17, 0.01)}L${at(0.17, 0.73)}L${at(0.83, 0.73)}L${at(0.83, 0.01)}Z`;
    return outside + inside;
  },
};
const GAP: Glyph = { em: 0.25, draw: () => "" };

/**
 * Loads what the texts need of the fonts, which are split in parts of a few
 * characters each. Of what they lack, an emoji is left out next to other
 * characters, and anything else is drawn as an empty box.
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
  const fonts = new Map<string, Promise<Font>>();
  const load = (file: string) => {
    const font =
      fonts.get(file) ?? read(file, readFont, ({ buffer }) => parse(buffer));
    fonts.set(file, font);
    return font;
  };
  const glyphs = new Map<string, Glyph | null>();
  const find = async (character: string): Promise<Glyph | null> => {
    const code = character.codePointAt(0) ?? 0;
    const part = parts.find(({ ranges }) =>
      ranges.some(([first = 0, last = 0]) => first <= code && code <= last),
    );
    if (part) {
      const font = await load(part.file);
      const glyph = font.charToGlyph(character);
      return {
        em: (glyph.advanceWidth ?? 0) / font.unitsPerEm,
        draw: (x, size) => glyph.getPath(x, 0, size).toPathData(1),
      };
    }
    if (EMOJI.test(character)) return null;
    return BLANK.test(character) ? GAP : BOX;
  };
  await Promise.all(
    [...new Set(texts.flatMap(charactersOf))].map(async (character) =>
      glyphs.set(character, await find(character)),
    ),
  );

  const glyphsOf = (text: string): Glyph[] => {
    const found = charactersOf(text).map((character) => {
      const glyph = glyphs.get(character);
      if (glyph === undefined)
        throw new Error(`The text with "${character}" was not loaded`);
      return glyph;
    });
    const known = found.filter((glyph) => glyph !== null);
    return known.length > 0 ? known : found.map(() => BOX);
  };
  const measure = (text: string, size: number, tracking = 0) =>
    glyphsOf(text).reduce((width, { em }) => width + em * size + tracking, 0);
  return {
    measure,
    line: (text, size, tracking = 0) => {
      let x = 0;
      let path = "";
      for (const { em, draw } of glyphsOf(text)) {
        path += draw(x, size);
        x += em * size + tracking;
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
