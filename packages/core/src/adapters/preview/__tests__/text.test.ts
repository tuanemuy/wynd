import { isSystemError } from "@repo/core/application/errors";
import { describe, expect, it } from "vitest";
import { breakInTwo, cutToWidth, loadTypeface } from "../text";
import { readFont } from "./engines";

/** Of the private use area, so that no font has it. */
const UNKNOWN = "\u{e000}";

/** The empty box that stands for a character without a shape. */
const boxOf = async () =>
  (await loadTypeface([UNKNOWN], readFont)).line(UNKNOWN, 100).path;

describe("loadTypeface", () => {
  it("has a shape for the characters of JIS X 0208", async () => {
    const decoder = new TextDecoder("euc-jp");
    const characters: string[] = [];
    for (let row = 0xa1; row <= 0xf4; row++) {
      for (let cell = 0xa1; cell <= 0xfe; cell++) {
        const character = decoder.decode(Uint8Array.of(row, cell));
        if (!character.includes("\ufffd")) characters.push(character);
      }
    }
    expect(characters.length).toBeGreaterThanOrEqual(6879);

    const typeface = await loadTypeface(characters, readFont);
    const box = await boxOf();
    const missing = characters.filter(
      (character) =>
        character !== "\u3000" &&
        ["", box].includes(typeface.line(character, 100).path),
    );
    // The only one that the font itself lacks.
    expect([...new Set(missing)]).toEqual(["≒"]);
  }, 60_000);

  it("reads the variants of kanji in names", async () => {
    const typeface = await loadTypeface(["髙﨑𠮷"], readFont);
    const box = await boxOf();
    for (const character of "髙﨑𠮷") {
      expect(typeface.line(character, 100).path).not.toBe(box);
    }
  });

  it("puts a mark that follows its letter on the letter", async () => {
    const typeface = await loadTypeface(["が", "か\u3099"], readFont);
    expect(typeface.line("か\u3099", 50)).toEqual(typeface.line("が", 50));
  });

  it("leaves out emoji, and marks another unknown character with a box", async () => {
    const typeface = await loadTypeface(["茶🏳️‍🌈👍🏽🍣", UNKNOWN], readFont);
    expect(typeface.line("茶🏳️‍🌈👍🏽🍣", 50)).toEqual(typeface.line("茶", 50));
    expect(typeface.line(UNKNOWN, 50)).toEqual({
      path: expect.stringMatching(/^(M[^Z]+Z){2}$/),
      width: 50,
    });
  });

  it("marks emoji with boxes where there is nothing else", async () => {
    const typeface = await loadTypeface(["🍣🍺", UNKNOWN], readFont);
    expect(typeface.line("🍣🍺", 50)).toEqual(
      typeface.line(UNKNOWN + UNKNOWN, 50),
    );
  });

  it.each([
    ["Hangul", "식당카페달"],
    ["simplified Chinese", "饺馆汉东"],
    ["traditional Chinese", "棧臺灣麵"],
    ["accented Latin", "éüñŻłćŞışőč"],
    ["Cyrillic", "КафеЇЄі"],
    ["Greek", "Ελλάδα"],
    ["Thai", "ร้านอาหาร"],
  ])("has a shape for %s", async (_, text) => {
    const typeface = await loadTypeface([text], readFont);
    const box = await boxOf();
    for (const character of text) {
      expect(["", box]).not.toContain(typeface.line(character, 100).path);
    }
  });

  it("draws no box for a space that the fonts lack", async () => {
    const typeface = await loadTypeface(["\u1680"], readFont);
    expect(typeface.line("\u1680", 100)).toEqual({ path: "", width: 25 });
  });

  it("adds the tracking after each character", async () => {
    const typeface = await loadTypeface(["木屋町"], readFont);
    expect(typeface.measure("木屋町", 100)).toBe(300);
    expect(typeface.measure("木屋町", 100, 10)).toBe(330);
    expect(typeface.line("木屋町", 100, 10).width).toBe(330);
  });

  it("throws when a font cannot be read", async () => {
    const failed = await loadTypeface(["茶"], async () => {
      throw new Error("offline");
    }).catch((error: unknown) => error);
    expect(isSystemError(failed)).toBe(true);
  });
});

it.each([
  ["あいうえお", 5, "あいうえお"],
  ["あいうえおか", 5, "あいうえ…"],
  ["あいう えおか", 5, "あいう…"],
])("cuts %s at %i", (text, width, cut) => {
  expect(cutToWidth(text, width, (part) => [...part].length)).toBe(cut);
});

describe("breakInTwo", () => {
  it.each<[string, number, string[]]>([
    ["あいうえお", 5, ["あいうえお"]],
    ["あいうえおか", 5, ["あいうえお", "か"]],
    ["あいうえおかきくけこ", 5, ["あいうえお", "かきくけこ"]],
    ["あいうえおかきくけこさ", 5, ["あいうえお", "かきくけ…"]],
    // Japanese does not start a line with these.
    ["あいうえーおか", 4, ["あいう", "えーおか"]],
    ["あいうえ。）お", 4, ["あいう", "え。）お"]],
    ["Cafe Luna Bar", 9, ["Cafe Luna", "Bar"]],
    ["Cafe Luna Bar", 8, ["Cafe", "Luna Bar"]],
    ["喫茶Luna東", 5, ["喫茶", "Luna東"]],
    ["Llanfairpwll", 5, ["Llanf", "airp…"]],
    ["𠮷𠮷𠮷", 2, ["𠮷𠮷", "𠮷"]],
  ])("breaks %s at %i", (text, width, lines) => {
    expect(breakInTwo(text, width, (part) => [...part].length)).toEqual(lines);
  });
});
