import { describe, expect, it } from "vitest";
import { addressParts, areaOf, municipalityParts, placeNameOf } from "../area";
import { MUNICIPALITIES } from "./municipalities";

describe("areaOf", () => {
  it.each([
    ["京都府京都市中京区木屋町通三条下る", "木屋町通三条下る"],
    ["京都市中京区木屋町三条", "木屋町三条"],
    ["東京都渋谷区神南1-1-1", "神南"],
    ["東京都渋谷区神南１－１－１", "神南"],
    ["奈良県高市郡明日香村岡1", "岡"],
    ["奈良県高市郡高取町上土佐2", "上土佐"],
    ["〒110-0001 東京都台東区谷中1-2-3", "谷中"],
    ["１１０－０００１東京都台東区谷中１", "谷中"],
    ["東京都台東区 谷中1-2", "谷中"],
    ["神奈川県横浜市保土ケ谷区上星川1", "上星川"],
    ["富山県中新川郡上市町若杉1", "若杉"],
    ["佐賀県杵島郡大町町大町5", "大町"],
    ["東京都八丈島八丈町三根1", "三根"],
    ["東京都町田市原町田6-1", "原町田"],
    ["東京都東村山市本町1-2-3", "本町"],
    ["三重県四日市市諏訪町1-1", "諏訪町"],
    ["千葉県市川市八幡1-1-1 みなもビル", "八幡"],
    ["奈良県大和郡山市北郡山町1", "北郡山町"],
    ["福島県郡山市駅前1-1", "駅前"],
    ["北海道余市郡余市町黒川町1", "黒川町"],
    ["群馬県佐波郡玉村町下新田1", "下新田"],
    ["長野県北佐久郡軽井沢町軽井沢1", "軽井沢"],
    ["沖縄県那覇市 おもろまち", "おもろまち"],
    ["新潟県村上市1-1", null],
    ["1-2-3", null],
    ["どこかの島", null],
  ])("shows %s as %s", (address, area) => {
    expect(areaOf(address)).toBe(area);
  });
});

describe("placeNameOf", () => {
  it.each([
    ["京都府京都市中京区六角通3-4", "京都市中京区 六角通"],
    ["東京都渋谷区1-2-3", "渋谷区"],
    ["どこかの島", null],
  ])("shows %s as %s", (address, name) => {
    expect(placeNameOf(address)).toBe(name);
  });
});

it("reads each municipality of Japan, whatever its town is called", () => {
  const NAME = /^(?:(.+市)(.+区)|((?:高市|余市|[^市]+?)郡)(.+[町村])|(.+))$/;
  const towns =
    " 本町1 市場町1 町1 区画1 上村1 市1 村松1 神南1 郡町2 中区1 1".split(" ");
  const wrong: string[] = [];
  for (const name of Object.values(MUNICIPALITIES).join(" ").split(" ")) {
    const parts = (NAME.exec(name) ?? []).slice(1).filter(Boolean);
    // Also without its city or its district.
    for (const written of [parts, parts.slice(-1)]) {
      for (const town of towns) {
        const read = municipalityParts(written.join("") + town);
        if (read.join("|") !== written.join("|")) {
          wrong.push(`${written.join("")}${town}: ${read.join("|")}`);
        }
      }
    }
  }
  expect(wrong).toEqual([]);
});

describe("addressParts", () => {
  it.each([
    [
      "〒602-0001京都府京都市上京区1-2",
      ["〒602-0001", "京都府", "京都市", "上京区", "1-2"],
    ],
    [
      "長野県北佐久郡軽井沢町長倉",
      ["", "長野県", "北佐久郡", "軽井沢町", "長倉"],
    ],
    ["渋谷区神南1", ["", "", "渋谷区", "神南1"]],
    ["長野市県町484", ["", "", "長野市", "県町484"]],
    ["北諸県郡三股町樺山1", ["", "", "北諸県郡", "三股町", "樺山1"]],
    ["福島県郡山市駅前1", ["", "福島県", "郡山市", "駅前1"]],
    [
      "東京都八丈島八丈町大賀郷1",
      ["", "東京都", "八丈島", "八丈町", "大賀郷1"],
    ],
    ["somewhere", ["", "", "somewhere"]],
  ])("splits %j", (address, parts) => {
    expect(addressParts(address)).toEqual(parts);
  });

  it("splits each municipality like `municipalityParts`, without its prefecture as well", () => {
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
