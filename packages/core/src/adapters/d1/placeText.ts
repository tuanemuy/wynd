import { municipalityParts } from "@repo/core/area";
import { toSearchText } from "@repo/core/lib/searchText";

const withoutSpaces = (text: string) => toSearchText(text).replace(/\s/g, "");

/** Two names with the same key are the same name. */
export const nameKey = withoutSpaces;

const PREFECTURES =
  "北海道|(?:青森|岩手|宮城|秋田|山形|福島|茨城|栃木|群馬|埼玉|千葉|神奈川|新潟|富山|石川|福井|山梨|長野|岐阜|静岡|愛知|三重|滋賀|兵庫|奈良|和歌山|鳥取|島根|岡山|広島|山口|徳島|香川|愛媛|高知|福岡|佐賀|長崎|熊本|大分|宮崎|鹿児島|沖縄)県|東京都|京都府|大阪府";
const PREFECTURE = new RegExp(`^(?:${PREFECTURES})`);
const PREFECTURE_AT_END = new RegExp(`(?:${PREFECTURES})$`);
/**
 * A number in the name of a street or of a town, which a block follows:
 * "南1条西2-3", "東1線5" or "5番町9-1".
 */
const COUNTERS = "条|線|地割|区|番町|番丁";
/**
 * Kanji before what is also written with digits. The others belong to a name:
 * "三軒茶屋", "六本木" or "八丁堀". So do those right after a block, such as
 * "2-3四条ビル". No number of these is 100 or more.
 */
const KANJI_NUMBER = new RegExp(
  `(?<!\\d(?:番地|番|号)?)(?:[一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])(?=${COUNTERS}|丁目|(?:丁|号)(?:\\d|$))`,
  "g",
);
const KANJI_DIGITS = "〇一二三四五六七八九";

/** "二十三" for example. */
function fromKanji(numeral: string): string {
  const [tens, ones] = numeral.includes("十")
    ? numeral.split("十")
    : [null, numeral];
  const digit = (text = "") => KANJI_DIGITS.indexOf(text);
  if (tens === null) return String(digit(ones));
  return String((tens ? digit(tens) : 1) * 10 + (ones ? digit(ones) : 0));
}

/** Also "本通1丁目北3", where the town goes on after its 丁目. */
const IN_NAME = `${COUNTERS}|町|丁目(?:[東西南北上下]町?|横町|大横|本通り)(?=\\d)`;
/** Up to the block. */
const BLOCK = new RegExp(
  `^(?:\\D*\\d+(?:${IN_NAME}))*\\D*\\d+(?:-\\d+)*(?!-?\\d|${IN_NAME})`,
);

/**
 * The one form of what an address can be written with: digits, "1-2-3" for a
 * block, also for "1丁2-3" as in Sakai, "2丁目北7" also for "2北7-25", and "ケ"
 * for the small one.
 */
const withPlainNumbers = (text: string) =>
  text
    .replaceAll("ゖ", "け")
    .replace(KANJI_NUMBER, fromKanji)
    .replace(
      /(\d)(?:(?:丁目|丁|番地|番|号)[-‐‑–—−ーの]?|[‐‑–—−ーの])(?=\d)/g,
      "$1-",
    )
    .replace(/(?<![\d-])(\d+)-?(?=[東西南北]\d+-\d)/g, "$1丁目");

const withoutPostalCode = (address: string) =>
  withPlainNumbers(withoutSpaces(address)).replace(
    /^〒?\d{3}[-‐‑–—−ー]\d{4}/,
    "",
  );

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
 * Whether a typed address may be the other one, and only leaves out a part of
 * it: the end, such as the block, or what stands before the ward or the town.
 * What is there has to be whole: "津市" is no part of "大津市".
 */
export function isPartOfAddress(typed: string, full: string): boolean {
  const [prefecture, other] = [prefectureOf(typed), prefectureOf(full)];
  if (prefecture && other && prefecture !== other) return false;
  const key = addressKey(typed);
  if (key === "") return prefecture === other;

  const municipality = municipalityParts(addressKey(full));
  const local = addressKey(full).slice(municipality.join("").length);
  const [, town = "", block = ""] = /^(.*?)(\d+(?:-\d+)*)?$/.exec(local) ?? [];
  const parts = [...municipality, town, ...block.split(/(?=-)/)];
  // What follows a prefecture is where the rest of an address starts.
  const latest = prefecture && !other ? 0 : municipality.length;
  return parts.some((_, start) => {
    if (start > latest || (start > 0 && !parts[start])) return false;
    return parts.some(
      (_, last) => parts.slice(start, last + 1).join("") === key,
    );
  });
}

/** Whether a text, such as the bio of an account, contains the address. */
export function mentionsAddress(text: string, address: string): boolean {
  const written = withPlainNumbers(
    toSearchText(text)
      .replace(/\s+/g, " ")
      // Those in a block. The others may stand before an address.
      .replace(/(?<=\d|丁目|番地|番|号) | (?=[\d丁番号の‐‑–—−ー-])/g, ""),
  );
  const key = [...addressKey(address)]
    .map((char) => char.replace(/[\\^$.*+?()[\]{}|/]/, "\\$&"))
    .join(" ?");
  if (key === "") return false;
  // "1-1" is not the start of "1-12" or of "1-1-3".
  return [...written.matchAll(new RegExp(`${key}(?!-?\\d)`, "g"))].some(
    ({ index }) => {
      const before = written.slice(0, index);
      const [prefecture] =
        PREFECTURE_AT_END.exec(before.replaceAll(" ", "")) ?? [];
      return prefecture === undefined
        ? // "津市" is not in "大津市".
          !/\p{Script=Han}$/u.test(before)
        : [null, prefecture].includes(prefectureOf(address));
    },
  );
}
