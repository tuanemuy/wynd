import { toSearchText } from "@repo/core/lib/searchText";

const withoutSpaces = (text: string) => toSearchText(text).replace(/\s/g, "");

/** Two names with the same key are the same name. */
export const nameKey = withoutSpaces;

const PREFECTURE = /^(?:東京都|北海道|京都府|大阪府|[^\d市区町村]{2,3}県)/;
const KANJI_BLOCK =
  /(?:[一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])(?=丁目)/g;
const KANJI_DIGITS = "〇一二三四五六七八九";

/** "二十三" for example. Japanese blocks stay below 100. */
function fromKanji(numeral: string): string {
  const [tens, ones] = numeral.includes("十")
    ? numeral.split("十")
    : [null, numeral];
  const digit = (text = "") => KANJI_DIGITS.indexOf(text);
  if (tens === null) return String(digit(ones));
  return String((tens ? digit(tens) : 1) * 10 + (ones ? digit(ones) : 0));
}

/** Up to the block. "南1条西2-3" has a number in the name of its town. */
const BLOCK = /^(?:\D*\d+(?:条|線|地割|区|町))*\D*\d+(?:-\d+)*/;

/** Writes the numbers of a block as "1-2-3". */
const withPlainBlocks = (text: string) =>
  withoutSpaces(text)
    .replace(KANJI_BLOCK, fromKanji)
    .replace(/(\d)(?:丁目|番地の|番地|番|号|[‐‑–—−ーの])(?=\d)/g, "$1-");

const withoutPostalCode = (address: string) =>
  withPlainBlocks(address).replace(/^〒?\d{3}[-‐‑–—−ー]\d{4}/, "");

/**
 * Two addresses with the same key are the same block. The prefecture, the
 * postal code and what follows the block, such as a building, do not count.
 */
export function addressKey(address: string): string {
  const text = withoutPostalCode(address).replace(PREFECTURE, "");
  return BLOCK.exec(text)?.[0] ?? text;
}

/** `null` when the address leaves it out. */
export const prefectureOf = (address: string): string | null =>
  PREFECTURE.exec(withoutPostalCode(address))?.[0] ?? null;

/** Whether a typed address names another prefecture than the full one. */
export function isElsewhere(typed: string, full: string): boolean {
  const prefecture = prefectureOf(typed);
  if (prefecture === null) return false;
  const other = prefectureOf(full);
  // What follows a prefecture is where the rest of an address starts.
  return other === null
    ? !addressKey(full).startsWith(addressKey(typed))
    : other !== prefecture;
}

/** The key, then those of the larger blocks that the block is a part of. */
export function enclosingKeys(key: string): string[] {
  const keys = [key];
  for (let rest = key; /\d-\d+$/.test(rest); ) {
    rest = rest.replace(/-\d+$/, "");
    keys.push(rest);
  }
  return keys;
}

/**
 * Whether a typed address leaves out a part of the other one: the end, such as
 * the block, or the municipality before the town. A block that is there has to
 * be whole. Both are keys.
 */
export function isPartOfAddress(typed: string, full: string): boolean {
  const start = full.indexOf(typed);
  const before = full.slice(0, start);
  const after = full.slice(start + typed.length);
  return (
    start >= 0 &&
    !(/\d-?$/.test(before) && /^\d/.test(typed)) &&
    !(/\d$/.test(typed) && /^\d/.test(after))
  );
}

/** Whether a text, such as the bio of an account, contains the address. */
export function mentionsAddress(text: string, address: string): boolean {
  const key = addressKey(address);
  const written = withPlainBlocks(text);
  const start = written.indexOf(key);
  // "1-1" is not the start of "1-12" or of "1-1-3".
  return start >= 0 && !/^-?\d/.test(written.slice(start + key.length));
}
