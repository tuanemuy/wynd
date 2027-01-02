const KATAKANA = /[\u30a1-\u30f6\u30fd\u30fe]/g;
const KATAKANA_TO_HIRAGANA = 0x60;

/**
 * The form in which texts are compared in a search: width, letter case and the
 * two kana do not matter.
 */
export function toSearchText(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(KATAKANA, (kana) =>
      String.fromCharCode(kana.charCodeAt(0) - KATAKANA_TO_HIRAGANA),
    );
}

/**
 * The form in which names are compared in a search: that of `toSearchText`, where
 * ヶ and ケ are the same. 市ヶ谷 and 鎌ケ谷 are written with both.
 */
export const toNameText = (text: string): string =>
  toSearchText(text).replaceAll("ゖ", "け");
