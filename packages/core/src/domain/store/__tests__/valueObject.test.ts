import { describe, expect, it } from "vitest";
import {
  Address,
  ImageFormat,
  type ImageKey,
  StoreLink,
  StoreName,
  StoreProfile,
} from "../valueObject";

describe.each([
  ["StoreName", StoreName, 100],
  ["Address", Address, 200],
])("%s.parse", (_, type, max) => {
  it(`takes up to ${max} characters on one line`, () => {
    const longest = "あ".repeat(max);
    expect(type.parse(` ${longest} `)).toEqual({ ok: true, value: longest });
    expect(type.parse(`${longest}あ`).ok).toBe(false);
    expect(type.parse("a\nb").ok).toBe(false);
  });
});

describe("StoreProfile.create", () => {
  const iconKey = "icon" as ImageKey;

  it.each([
    [iconKey, "bio", { iconKey, bio: "bio" }],
    [iconKey, "", { iconKey, bio: null }],
    [null, " a\nb ", { iconKey: null, bio: " a\nb " }],
    [null, "𠮷".repeat(1000), { iconKey: null, bio: "𠮷".repeat(1000) }],
    [null, "", null],
    [null, null, null],
  ])("makes a profile of %j and a bio", (icon, bio, value) => {
    expect(StoreProfile.create({ iconKey: icon, bio })).toEqual({
      ok: true,
      value,
    });
  });

  it("refuses a bio of 1001 characters", () => {
    expect(StoreProfile.create({ iconKey, bio: "あ".repeat(1001) })).toEqual({
      ok: false,
      error: { kind: "InvalidBio" },
    });
  });
});

describe("ImageFormat.detect", () => {
  const bytes = (text: string) =>
    Uint8Array.from(text, (character) => character.charCodeAt(0));

  it.each([
    ["\xff\xd8\xff\xe0", "image/jpeg"],
    ["\x89PNG\r\n\x1a\n...", "image/png"],
    ["RIFF....WEBPVP8 ", "image/webp"],
    ["RIFF....WAVEfmt ", null],
    ["GIF89a", null],
    ["\x89PNG", null],
    ["", null],
  ])("goes by the first bytes (%j)", (content, format) => {
    expect(ImageFormat.detect(bytes(content))).toBe(format);
  });
});

describe("StoreLink.parse", () => {
  const social = (kind: string, url: string, handle: string) => ({
    kind,
    url: `https://${url}`,
    handle,
    key: `${kind}:${handle}`,
  });
  const site = (url: string, key: string) => ({
    kind: "website",
    url,
    handle: null,
    key: `website:${key}`,
  });
  const longest = "a".repeat(50);

  it.each([
    [
      " https://www.instagram.com/Hinata_Cafe/?hl=ja#a ",
      social("instagram", "instagram.com/hinata_cafe", "hinata_cafe"),
    ],
    [
      "http://m.instagram.com/hinata.cafe/reels/",
      social("instagram", "instagram.com/hinata.cafe", "hinata.cafe"),
    ],
    [
      `https://instagram.com/${longest}`,
      social("instagram", `instagram.com/${longest}`, longest),
    ],
    [
      "https://www.tiktok.com/@Shop-A/video/1",
      social("tiktok", "tiktok.com/@shop-a", "shop-a"),
    ],
    ["https://twitter.com/Shop_A", social("x", "x.com/shop_a", "shop_a")],
    ["https://X.com/shop_a/status/1", social("x", "x.com/shop_a", "shop_a")],
    [
      "https://www.facebook.com/shop.a",
      social("facebook", "facebook.com/shop.a", "shop.a"),
    ],
    [
      "https://m.youtube.com/@shop_a",
      social("youtube", "youtube.com/@shop_a", "shop_a"),
    ],
    [
      "https://www.threads.com/@shop_a",
      social("threads", "threads.net/@shop_a", "shop_a"),
    ],
  ])("reads an account from %s", (raw, value) => {
    expect(StoreLink.parse(raw)).toEqual({ ok: true, value });
  });

  it.each([
    ["https://komugi.example/", "https://komugi.example", "komugi.example"],
    [
      "http://www.Komugi.example/Shop/?a=1#b",
      "http://www.komugi.example/Shop",
      "komugi.example/shop",
    ],
    [
      "https://user:pass@komugi.example:8443/",
      "https://komugi.example:8443",
      "komugi.example:8443",
    ],
    [
      "https://www.m.komugi.example//",
      "https://www.m.komugi.example",
      "komugi.example",
    ],
    [
      "https://a.www.komugi.example",
      "https://a.www.komugi.example",
      "a.www.komugi.example",
    ],
    ["https://x.com/search?q=a", "https://x.com/search", "x.com/search"],
    ["https://m.example/a", "https://m.example/a", "m.example/a"],
    [
      "https://instagram.com/p/Abc/",
      "https://instagram.com/p/Abc",
      "instagram.com/p/abc",
    ],
    [
      "https://instagram.com/Explore",
      "https://instagram.com/Explore",
      "instagram.com/explore",
    ],
    [
      `https://instagram.com/${longest}a`,
      `https://instagram.com/${longest}a`,
      `instagram.com/${longest}a`,
    ],
    ["https://instagram.com", "https://instagram.com", "instagram.com"],
    ["https://tiktok.com/shop", "https://tiktok.com/shop", "tiktok.com/shop"],
    [
      "https://www.facebook.com/profile.php?ref=a&id=100011#b",
      "https://www.facebook.com/profile.php?id=100011",
      "facebook.com/profile.php?id=100011",
    ],
    [
      "https://m.youtube.com/Watch/?v=aB_-9&t=1",
      "https://m.youtube.com/Watch?v=aB_-9",
      "youtube.com/watch?v=ab_-9",
    ],
    [
      `https://youtube.com/watch?v=${longest}`,
      `https://youtube.com/watch?v=${longest}`,
      `youtube.com/watch?v=${longest}`,
    ],
    [
      "https://facebook.com/profile.php/a?id=1",
      "https://facebook.com/profile.php/a",
      "facebook.com/profile.php/a",
    ],
    [
      "https://google.com/about",
      "https://google.com/about",
      "google.com/about",
    ],
    [
      "https://nottabelog.com/a",
      "https://nottabelog.com/a",
      "nottabelog.com/a",
    ],
  ])("takes %s for a site", (raw, url, key) => {
    expect(StoreLink.parse(raw)).toEqual({ ok: true, value: site(url, key) });
  });

  it.each([
    "",
    "喫茶ひなた",
    "instagram.com/hinata_cafe",
    "https:instagram.com/a",
    "https://",
    "ftp://komugi.example/",
    "javascript:alert(1)",
    "https://a b.example/",
    "https://a.example/ https://b.example/",
    "https://tabelog.com/tokyo/",
    "https://TABELOG.com./tokyo/",
    "https://s.tabelog.com/tokyo/A1311/",
    "https://retty.me/area/",
    "https://beauty.hotpepper.jp/slnH000000000/",
    "https://maps.google.com/?q=a",
    "https://maps.app.goo.gl/abc",
    "https://www.google.com/maps/place/a",
    "https://goo.gl/maps/abc",
    "https://facebook.com/profile.php",
    "https://facebook.com/profile.php?id=",
    "https://facebook.com/profile.php?id=1%262",
    "https://facebook.com/profile.php?v=1",
    `https://youtube.com/watch?v=${longest}a`,
  ])("refuses %j", (raw) => {
    expect(StoreLink.parse(raw)).toEqual({
      ok: false,
      error: { kind: "InvalidUrl" },
    });
  });
});
