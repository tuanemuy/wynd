import { municipalityParts } from "@repo/core/area";
import { toNameText } from "@repo/core/lib/searchText";
import { describe, expect, it } from "vitest";
import { MUNICIPALITIES } from "../../../__tests__/municipalities";
import { isInAddress } from "../storeAddress";

describe("isInAddress", () => {
  it.each([
    ["三宅村", "東京都三宅島三宅村坪田1", true],
    ["宅村", "東京都三宅島三宅村坪田1", false],
    ["八丈町大賀郷", "東京都八丈島八丈町大賀郷1", true],
    ["県町", "長野市県町484", true],
    ["県町", "長野県長野市南長野県町477-15", true],
    ["市役所", "群馬県前橋市大手町2-12-1前橋市役所内", true],
    ["市役所", "前橋市大手町2-12-1前橋市役所内", true],
    ["県庁", "静岡県somewhere静岡県庁西館", true],
    ["県庁", "静岡県静岡市葵区追手町9-6静岡県庁西館", true],
    ["市場", "東京都江東区豊洲6-5-1 東京都中央卸売市場", true],
    ["東京", "日本、〒150ー0041 東京都渋谷区神南1", true],
    ["京都", "日本、〒150ー0041 東京都渋谷区神南1", false],
    ["谷区", "日本、〒150ー0041 東京都渋谷区神南1", false],
    ["谷区", "〒150-0041 渋谷区神南1", false],
    ["都渋谷区", "東京都渋谷区神南1", false],
    ["京都", "東京都東京都渋谷区神南1", false],
    ["東京都渋谷区", "東京都東京都渋谷区神南1", true],
    ["谷区", "東京都東京都渋谷区神南1", false],
    ["京都", "東京都渋谷区Aビル 東京都渋谷区神南1 東京都渋谷区", false],
    ["谷区", "東京都渋谷区Aビル 東京都渋谷区神南1 東京都渋谷区", false],
    ["渋谷区神南", "東京都渋谷区Aビル 東京都渋谷区神南1", true],
    ["る東京都", "東京都渋谷区Aビル 東京都渋谷区神南1", true],
    ["東京都渋谷区", "東京都\u200e渋谷区神南1", true],
    ["1", "東京都渋谷区神南1", true],
    ["神奈川", "東京都渋谷区神南1", false],
  ])("tells whether %j is in %j", (term, address, expected) => {
    expect(isInAddress(term, address)).toBe(expected);
  });

  it("takes each municipality from its start only, without its prefecture as well", () => {
    for (const name of Object.values(MUNICIPALITIES).join(" ").split(" ")) {
      const parts = municipalityParts(name).map(toNameText);
      for (const part of parts) {
        expect(isInAddress(part, `${name}1-2`)).toBe(true);
        const end = part.slice(1);
        expect(isInAddress(end, `${name}1-2`)).toBe(parts.includes(end));
      }
    }
  });
});
