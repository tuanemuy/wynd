import { expect, it } from "vitest";
import { sharedUrl } from "../sharedUrl";

const URL = "https://www.instagram.com/hinata_cafe?igsh=a%3D";

it.each([
  [{ url: URL, text: "https://other.example" }, URL],
  [{ url: "", text: `見て！ ${URL}` }, URL],
  [{ text: `いい店「${URL}」です。` }, URL],
  [{ text: "See (https://a.example/b)." }, "https://a.example/b"],
  [{ url: "Hinata", title: URL }, URL],
  [{ text: "HTTPS://A.example\nhttps://b.example" }, "HTTPS://A.example"],
  [{ text: "喫茶ひなた" }, ""],
  [{ text: 1, url: null }, ""],
  [{}, ""],
])("finds the URL in %j", (shared, url) => {
  expect(
    sharedUrl({ url: undefined, text: undefined, title: undefined, ...shared }),
  ).toBe(url);
});
