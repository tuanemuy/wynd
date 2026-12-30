/** A font with a few of the characters, and which ones it has. */
export type FontPart = Readonly<{
  file: string;
  ranges: readonly (readonly number[])[];
}>;

/** Lists the parts, next to them. */
export const FONT_PARTS_FILE = "parts.json";
