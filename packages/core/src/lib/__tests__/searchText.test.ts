import { describe, expect, it } from "vitest";
import { toSearchText } from "../searchText";

describe("toSearchText", () => {
  it.each([
    ["LUNA", "luna"],
    ["ＬＵＮＡ", "luna"],
    ["ｶﾌｪ ﾙﾅ", "かふぇ るな"],
    ["ガーデン", "がーでん"],
    ["ァヶヴヽ", "ぁゖゔゝ"],
    ["渋谷駅", "渋谷駅"],
  ])("turns %s into %s", (text, expected) => {
    expect(toSearchText(text)).toBe(expected);
  });

  it("does not change a text that is already in the form", () => {
    const text = toSearchText("ｶﾞ ＬＵＮＡ ヴァイオリン");
    expect(toSearchText(text)).toBe(text);
  });
});
