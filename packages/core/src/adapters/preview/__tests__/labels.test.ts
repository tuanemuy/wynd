import { describe, expect, it } from "vitest";
import { placeLabels } from "../labels";
import type { NamedRun } from "../streets";

const BOX = { left: 0, top: 0, right: 1200, bottom: 374 };
const STORE = { left: 750, top: 100, right: 920, bottom: 280 };
const across = (name: string, y: number, from = 0, to = 1200): NamedRun => ({
  name,
  water: false,
  from: { x: from, y },
  to: { x: to, y },
});
const pick = (runs: NamedRun[], places: [string, number, number][] = []) =>
  placeLabels(
    { runs, places: places.map(([name, x, y]) => ({ name, at: { x, y } })) },
    BOX,
    STORE,
  ).texts;

describe("placeLabels", () => {
  it("names a place and the streets", () => {
    expect(pick([across("鈴の通", 330)], [["中京区", 250, 70]])).toEqual([
      "中京区",
      "鈴の通",
    ]);
  });

  it("names one place, the first that fits", () => {
    expect(
      pick(
        [],
        [
          ["端の町", 20, 70],
          ["中京区", 250, 70],
          ["下京区", 250, 300],
        ],
      ),
    ).toEqual(["中京区"]);
  });

  it("names a street once, and three at most, the longest first", () => {
    expect(
      pick([
        across("一", 40, 0, 400),
        across("二", 120, 0, 500),
        across("三", 200, 0, 600),
        across("三", 200, 0, 300),
        across("四", 330, 0, 700),
      ]),
    ).toEqual(["四", "三", "二"]);
  });

  it("leaves out what touches the edge, the store or another name", () => {
    expect(
      pick(
        [
          across("端の通", 5),
          across("店の通", 180, 700, 1000),
          across("重なる通", 70, 0, 500),
          across("短い通", 330, 0, 60),
        ],
        [["中京区", 250, 70]],
      ),
    ).toEqual(["中京区"]);
  });
});
