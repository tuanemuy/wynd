import { MUNICIPALITIES } from "@repo/core/__tests__/municipalities";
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

describe("mentionsAddress, before the address", () => {
  const address = "三重県津市丸之内1-1";
  it.each([
    ["津市丸之内1-1", true],
    ["本日も営業 津市 丸之内 一丁目 1番", true],
    ["三重県 津市丸之内1-1", true],
    ["住所は津市丸之内1-1", true],
    ["〒514-0033 津市丸之内1-1", true],
    ["大津市丸之内1-1", false],
    ["滋賀県津市丸之内1-1", false],
    ["滋賀県 津市丸之内1-1", false],
    ["大津市丸之内1-1 と 津市丸之内1-1", true],
  ])("%j: %s", (text, mentioned) => {
    expect(mentionsAddress(text, address)).toBe(mentioned);
  });
});

describe("isPartOfAddress", () => {
  const full = "東京都渋谷区神南11-1-3";
  it.each([
    [full, true],
    ["東京都", true],
    ["渋谷区", true],
    ["渋谷区神南", true],
    ["渋谷区神南11", true],
    ["渋谷区神南11-1", true],
    ["神南11-1-3", true],
    ["大阪府", false],
    ["渋谷区神南1", false],
    ["渋谷区神", false],
    ["南11-1-3", false],
    ["渋谷区神南11-1-3-4", false],
    ["11-1-3", false],
    ["1-1-3", false],
    ["1-3", false],
    ["渋谷区宇田川町", false],
  ])("%j: %s", (typed, part) => {
    expect(isPartOfAddress(typed, full)).toBe(part);
  });

  it.each([
    ["津市", "滋賀県大津市浜大津1-1-1"],
    ["東区", "東京都台東区谷中1-1"],
    ["南区", "福岡県福岡市城南区鳥飼1-1"],
    ["村山市", "東京都東村山市本町1-1"],
    ["大阪府東区", "大阪府大阪市城東区中央1-1"],
    ["東京都北区", "大阪府大阪市北区梅田3-1"],
    ["札幌市東区", "福岡県福岡市東区箱崎1-1"],
    ["港区芝", "東京都港区芝浦1-1"],
  ])("does not take %j for a part of %j", (typed, other) => {
    expect(isPartOfAddress(typed, other)).toBe(false);
  });

  it.each([
    ["札幌市中央区南1条西2", "北海道札幌市中央区南1条西2-3-4", true],
    ["札幌市中央区南1条西", "北海道札幌市中央区南1条西2-3-4", true],
    ["札幌市中央区南1", "北海道札幌市中央区南1条西2-3-4", false],
    ["東京都渋谷区", "渋谷区神南1-1", true],
    ["東京都中央区", "福岡市中央区薬院1-1", false],
    ["東京都", "渋谷区神南1-1", false],
    ["渋谷区1", "東京都渋谷区1-2", true],
    ["1", "東京都渋谷区1-2", false],
  ])("%j in %j: %s", (typed, other, part) => {
    expect(isPartOfAddress(typed, other)).toBe(part);
  });
});

describe("the municipalities of Japan", () => {
  const LOCAL = "本町1-1";
  const all = Object.entries(MUNICIPALITIES).flatMap(([prefecture, names]) =>
    names.split(" ").map((name) => {
      const [, outer = "", inner = name] =
        /^(.+市(?=.+区$)|(?:高市|余市|[^市]+?)郡(?=.+[町村]$))(.+)$/.exec(
          name,
        ) ?? [];
      return { prefecture, name, outer, inner };
    }),
  );
  /** Those with a name that holds the one of another. */
  const pairs = all.flatMap((one) =>
    all
      .filter(({ name }) => name.includes(one.inner) || name.includes(one.name))
      .map((other) => [one, other] as const),
  );

  it("are told apart where the name of one is in that of another", () => {
    const wrong: string[] = [];
    let apart = 0;
    for (const [one, { prefecture, name, outer, inner }] of pairs) {
      const full = `${prefecture}${name}${LOCAL}`;
      const is = (typed: string, expected: boolean) => {
        if (!expected) apart += 1;
        for (const end of ["", "本町", LOCAL]) {
          if (isPartOfAddress(typed + end, full) !== expected) {
            wrong.push(`${typed}${end} in ${full}: ${!expected}`);
          }
        }
      };
      const samePrefecture = one.prefecture === prefecture;
      // As it is written in full, without the prefecture, or without the city
      // or the district.
      is(one.name, [name, inner].includes(one.name));
      is(one.inner, [name, inner].includes(one.inner));
      is(
        one.prefecture + one.name,
        samePrefecture && [name, inner].includes(one.name),
      );
      is(
        one.prefecture + one.inner,
        samePrefecture && [name, inner].includes(one.inner),
      );
      if (outer) is(outer.slice(1), false);
    }
    expect(wrong).toEqual([]);
    expect(pairs.length).toBeGreaterThan(all.length);
    expect(apart).toBeGreaterThan(1000);
  });

  it("are told apart in a text", () => {
    const wrong = pairs.filter(
      ([one, other]) =>
        mentionsAddress(
          `営業中 ${other.name}${LOCAL}`,
          one.prefecture + one.name + LOCAL,
        ) !==
        (one.name === other.name),
    );
    expect(wrong.map(([a, b]) => `${a.name} in ${b.name}`)).toEqual([]);
  });
});
