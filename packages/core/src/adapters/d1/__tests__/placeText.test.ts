import { describe, expect, it } from "vitest";
import { addressKey, isPartOfAddress, mentionsAddress } from "../placeText";

describe("addressKey", () => {
  it.each([
    ["東京都渋谷区神南1-1-1", "渋谷区神南1-1-1"],
    ["〒150-0041 東京都 渋谷区神南一丁目1番1号", "渋谷区神南1-1-1"],
    ["東京都渋谷区神南1‐1ー1 ルナビル2F", "渋谷区神南1-1-1"],
    ["神奈川県横浜市中区元町5丁目2番地の3", "横浜市中区元町5-2-3"],
    ["京都府京都市中京区三条通二十三丁目4", "京都市中京区三条通23-4"],
    ["東京都台東区谷中十丁目2", "台東区谷中10-2"],
    ["北海道札幌市中央区南1条西二丁目3-4 円山ビル", "札幌市中央区南1条西2-3-4"],
    ["存在しない住所", "存在しない住所"],
    ["", ""],
  ])("reads %j", (address, key) => {
    expect(addressKey(address)).toBe(key);
  });
});

describe("mentionsAddress", () => {
  const address = "東京都渋谷区神南1-1";
  it.each([
    ["渋谷区神南1丁目1番 で営業中", true],
    ["東京都渋谷区神南 1-1", true],
    ["渋谷区神南1-12", false],
    ["渋谷区神南1-1-3", false],
    ["渋谷のカフェ", false],
    ["", false],
  ])("%j: %s", (text, mentioned) => {
    expect(mentionsAddress(text, address)).toBe(mentioned);
  });
});

describe("isPartOfAddress", () => {
  const full = "渋谷区神南11-1-3";
  it.each([
    [full, true],
    ["渋谷区", true],
    ["渋谷区神南", true],
    ["渋谷区神南11", true],
    ["渋谷区神南11-1", true],
    ["神南11-1-3", true],
    ["渋谷区神南1", false],
    ["渋谷区神南11-1-3-4", false],
    ["1-1-3", false],
    ["1-3", false],
    ["渋谷区宇田川町", false],
  ])("%j: %s", (typed, part) => {
    expect(isPartOfAddress(typed, full)).toBe(part);
  });
});
