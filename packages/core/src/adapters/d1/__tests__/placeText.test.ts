import { MUNICIPALITIES } from "@repo/core/__tests__/municipalities";
import { describe, expect, it } from "vitest";
import { addressKey, isPartOfAddress, mentionsAddress } from "../placeText";
import { TOWN_NAMES } from "./townNames";

describe("addressKey", () => {
  it.each([
    ["東京都渋谷区神南1-1-1", "渋谷区神南1-1-1"],
    ["〒150-0041 東京都 渋谷区神南一丁目1番1号", "渋谷区神南1-1-1"],
    ["東京都渋谷区神南1‐1ー1 ルナビル2F", "渋谷区神南1-1-1"],
    ["神奈川県横浜市中区元町5丁目2番地の3", "横浜市中区元町5-2-3"],
    ["京都府京都市中京区三条通二十三丁目4", "京都市中京区3条通23-4"],
    ["東京都台東区谷中十丁目2", "台東区谷中10-2"],
    ["北海道札幌市中央区南1条西二丁目3-4 円山ビル", "札幌市中央区南1条西2-3-4"],
    ["存在しない住所", "存在しない住所"],
    ["", ""],
  ])("reads %j", (address, key) => {
    expect(addressKey(address)).toBe(key);
  });
});

/** The first one is as the data has it, and the others as people write it. */
describe("addressKey, however the numbers are written", () => {
  it.each([
    [
      "北海道札幌市中央区南一条西二丁目3",
      "札幌市中央区南1条西2丁目3",
      "北海道札幌市中央区南1条西2-3",
      "札幌市中央区南一条西二丁目3番地 円山ビル2F",
      "札幌市中央区南1条西2丁目-3",
    ],
    ["北海道旭川市十条通二十三丁目4", "旭川市10条通23丁目4"],
    [
      "大阪府堺市堺区大町東二丁1",
      "堺市堺区大町東2丁1",
      "堺市堺区大町東2丁目1番",
      "堺市堺区大町東2-1",
    ],
    ["新潟県新潟市中央区古町通六番町957", "新潟市中央区古町通6番町957"],
    ["宮城県仙台市青葉区一番町三丁目4", "仙台市青葉区1番町3-4"],
    ["和歌山県和歌山市九番丁15", "和歌山市9番丁15番地 九番丁ビル"],
    ["北海道帯広市別府町南十五線7", "帯広市別府町南15線7"],
    ["北海道空知郡上富良野町東一線北二十三号5", "空知郡上富良野町東1線北23号5"],
    ["岩手県花巻市成田第十七地割119", "花巻市成田第17地割119"],
    ["北海道北見市留辺蘂町旭一区8", "北見市留辺蘂町旭1区8"],
    ["北海道札幌市白石区本通二丁目北7", "札幌市白石区本通2丁目北7"],
    ["北海道札幌市白石区本通二丁目北7-25", "札幌市白石区本通2北7-25"],
    ["東京都渋谷区千駄ヶ谷三丁目26", "渋谷区千駄ケ谷3-26"],
    ["千葉県鎌ケ谷市新鎌ケ谷三丁目1", "鎌ヶ谷市新鎌ヶ谷3-1"],
    ["新潟県三条市三竹三丁目5", "三条市三竹3-5"],
    ["静岡県静岡市葵区与一三丁目7", "静岡市葵区与一3-7"],
  ])("%s", (kept, ...typed) => {
    expect(typed.map(addressKey)).toEqual(typed.map(() => addressKey(kept)));
    expect(addressKey(kept)).toMatch(/\d$/);
  });

  it("keeps the numbers that are in a name", () => {
    for (const local of [
      "港区六本木6-10",
      "世田谷区三軒茶屋2-1",
      "中央区八丁堀4-1",
      "港区麻布十番2-3",
      "一宮市千秋町一色5",
      "八王子市三崎町3-1",
      "四日市市八王子町7",
      "三重郡朝日町柿8",
      "八代市千丁町古閑出9",
      "京都市北区平野八丁柳町1",
    ]) {
      expect(addressKey(local)).toBe(local);
    }
  });

  it("ends with the block, before the number in the name of a building", () => {
    expect(addressKey("京都市下京区船頭町232-2 四条会館2F")).toBe(
      "京都市下京区船頭町232-2",
    );
    expect(addressKey("渋谷区神南1-2 北3-5号室")).toBe("渋谷区神南1-2");
    expect(addressKey("松山市二番町1丁目4-9 二番町ビル")).toBe(
      "松山市2番町1-4-9",
    );
  });

  it("tells the towns of Japan apart", () => {
    const towns = new Map<string, string>();
    for (const name of TOWN_NAMES) {
      const key = addressKey(`東京都港区${name}7`);
      expect(key).toMatch(/7$/);
      expect([name, towns.get(key)]).toEqual([name, undefined]);
      towns.set(key, name);
    }
    expect(towns.size).toBeGreaterThan(1000);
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

describe("addressKey, with what follows the block", () => {
  const AFTER = [
    ..." 2F,　２Ｆ, 2階, 2fl, B1, B1F, 地下1階, 201号室, 201, #201, 7ビル".split(
      ",",
    ),
    ..." 新都心ビル201号室, 第2ビル3F, 四条ビル, 番町ハイム, 町田ビル2F, 区民館,B1F".split(
      ",",
    ),
    ..."番地 2F,番地 四条ビル,-2F,-201号室, -2F,#201,、2F".split(","),
  ];

  it.each(AFTER)("leaves out %j", (after) => {
    for (const block of [
      "神戸市中央区元町通3",
      "那覇市おもろまち4丁目1",
      "那覇市おもろまち四丁目12",
      "札幌市中央区南一条西二丁目3",
      "堺市堺区大町東2丁1",
      "札幌市白石区本通二丁目北7",
    ]) {
      expect(addressKey(block + after)).toBe(addressKey(block));
    }
  });

  it.each([
    ["渋谷区神南1-2-3 4F", "渋谷区神南1-2-3"],
    ["渋谷区神南1丁目2番3号 4階", "渋谷区神南1-2-3"],
    ["渋谷区神南1丁目2番3号 303", "渋谷区神南1-2-3"],
    ["渋谷区神南1-2 　303", "渋谷区神南1-2"],
    ["渋谷区神南1-2 303", "渋谷区神南1-2"],
    ["渋谷区神南1-2 10-303", "渋谷区神南1-2"],
    ["渋谷区神南1-2FUJIビル", "渋谷区神南1-2"],
  ])("ends %j at the block", (typed, key) => {
    expect(addressKey(typed)).toBe(key);
  });

  it.each([
    ["渋谷区神南 2 1 - 8", "渋谷区神南21-8"],
    ["伊勢市上地町字川西 3 1 1 8 - 1", "伊勢市上地町字川西3118-1"],
    ["岡山市南区豊浜町 1 3 番 6 8 号", "岡山市南区豊浜町13-68"],
    ["石岡市東光台 4 丁目 1 0 番 1 号", "石岡市東光台4-10-1"],
    ["札幌市東区伏古 1 3 条 3 丁目 2 1 - 1", "札幌市東区伏古13条3-21-1"],
    ["豊橋市藤沢町 1 4 1", "豊橋市藤沢町141"],
    ["豊橋市藤沢町 1 4 1 2F", "豊橋市藤沢町|1|4|1||2f"],
    ["仙台市青葉区一番町 4 - 1", "仙台市青葉区1番町4-1"],
    ["和歌山市 5 番町 9 - 1", "和歌山市5番町9-1"],
    ["弥富市鍋平 2 - 4 7", "弥富市鍋平2-47"],
    ["西宮市産所町 14番地 5号 ビル1F", "西宮市産所町14-5"],
    ["高崎市田町1丁 目2-24", "高崎市田町1-2-24"],
    ["空知郡上富良野町東1線北23号 5", "空知郡上富良野町東1線北23-5"],
    ["〒 150 - 0041 渋谷区神南 1 - 1", "渋谷区神南1-1"],
  ])("reads %j, whose digits are apart", (typed, key) => {
    expect(addressKey(typed)).toBe(key);
  });

  /** Not a block that is only one of the readings. */
  it.each([
    ["渋谷区神南1-22F", "渋谷区神南1"],
    ["渋谷区神南5丁目2-13階", "渋谷区神南5-2"],
    ["渋谷区神南1-1 5-6", "渋谷区神南1"],
    ["渋谷区神南1丁目1 1番地", "渋谷区神南1"],
    ["神戸市中央区元町通32F", "神戸市中央区元町通|32f"],
    ["神戸市中央区元町通 2F", "神戸市中央区元町通||2f"],
    ["渋谷区神宮前1 16-5", "渋谷区神宮前|1|16-5"],
    ["渋谷区神宮前1 6", "渋谷区神宮前|1|6"],
  ])("does not choose a reading of %j", (typed, key) => {
    expect(addressKey(typed)).toBe(key);
  });

  it("gives every town of Japan the block and not the floor", () => {
    for (const name of TOWN_NAMES) {
      const block = addressKey(`${name}1`);
      for (const after of [" 2F", "　２階", " 201号室", " 四条ビル", "B1F"]) {
        expect([name, addressKey(`${name}1${after}`)]).toEqual([name, block]);
      }
    }
  });
});

it("mentionsAddress reads the numbers in the name of a town", () => {
  const written = "本日も営業 札幌市中央区 南1条 西2丁目 3";
  expect(mentionsAddress(written, "北海道札幌市中央区南一条西二丁目3")).toBe(
    true,
  );
  expect(mentionsAddress(written, "北海道札幌市中央区南一条西二丁目31")).toBe(
    false,
  );
  expect(mentionsAddress(written, "北海道札幌市中央区南二条西二丁目3")).toBe(
    false,
  );
  for (const [text, block] of [
    ["元町通3 2F で営業", "元町通3"],
    ["元町通3 2F で営業", "元町通32"],
  ] as const) {
    expect(mentionsAddress(text, block)).toBe(block === "元町通3");
  }
  expect(
    mentionsAddress("堺市堺区大町東2丁 1-10", "堺市堺区大町東二丁1-10"),
  ).toBe(true);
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
