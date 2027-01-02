import { municipalityParts } from "@repo/core/area";
import { describe, expect, it } from "vitest";
import { MUNICIPALITIES } from "../../../__tests__/municipalities";
import { addressParts, isInAddress } from "../storeAddress";

describe("addressParts", () => {
  it.each([
    [
      "〒602-0001京都府京都市上京区1-2",
      ["〒602-0001", "京都府", "京都市", "上京区", "1-2"],
    ],
    [
      "日本、〒602-0001京都府京都市上京区1-2",
      ["日本、〒602-0001", "京都府", "京都市", "上京区", "1-2"],
    ],
    ["〒150-0001渋谷区神南1", ["〒150-0001", "", "渋谷区", "神南1"]],
    ["長野市県町484", ["", "", "長野市", "県町484"]],
    ["福島県郡山市駅前1", ["", "福島県", "郡山市", "駅前1"]],
    ["東京都府中市本町1", ["", "東京都", "府中市", "本町1"]],
    [
      "東京都八丈島八丈町大賀郷1",
      ["", "東京都", "八丈島", "八丈町", "大賀郷1"],
    ],
    ["東京都三宅島三宅村坪田1", ["", "東京都", "三宅島", "三宅村", "坪田1"]],
    ["新宿区新宿1岡山県ビル", ["", "", "新宿区", "新宿1岡山県ビル"]],
    ["somewhere", ["", "", "somewhere"]],
  ])("splits %j", (address, parts) => {
    expect(addressParts(address)).toEqual(parts);
  });

  it("splits each municipality, without its prefecture as well", () => {
    for (const name of Object.values(MUNICIPALITIES).join(" ").split(" ")) {
      expect(addressParts(`${name}本町1`)).toEqual([
        "",
        "",
        ...municipalityParts(name),
        "本町1",
      ]);
    }
  });
});

describe("isInAddress", () => {
  it.each([
    ["三宅村", "東京都三宅島三宅村坪田1", true],
    ["県町", "長野市県町484", true],
    ["渋谷区", "東京都渋谷区神南1東京都ビル", true],
    ["宅村", "東京都三宅島三宅村坪田1", false],
    ["東京", "日本、〒150-0041 東京都渋谷区神南1", true],
    ["京都", "日本、〒150-0041 東京都渋谷区神南1", false],
  ])("tells whether %j is in %j", (term, address, expected) => {
    expect(isInAddress(term, address)).toBe(expected);
  });
});
