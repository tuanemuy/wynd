import { describe, expect, it } from "vitest";
import { loginTokenIn, loginUrlOf } from "../loginUrl";

const APP = "https://wynd.example";
const TOKEN = "a-B_9";

describe("the login URL", () => {
  it("carries the token to the page that completes the login", () => {
    expect(loginUrlOf(APP, TOKEN)).toBe(
      "https://wynd.example/login?token=a-B_9",
    );
    expect(loginUrlOf(`${APP}/`, "a&b=c")).toBe(
      "https://wynd.example/login?token=a%26b%3Dc",
    );
  });

  it.each([
    loginUrlOf(APP, TOKEN),
    `  ${loginUrlOf(APP, TOKEN)}\n`,
    `次のリンクを開くと、ログインできます。\n${loginUrlOf(APP, TOKEN)}\nこのリンクは`,
    `ログイン「${loginUrlOf(APP, TOKEN)}」`,
    "HTTPS://WYND.example/login?utm=1&token=a-B_9#x",
  ])("finds the token in %j", (text) => {
    expect(loginTokenIn(text, APP)).toBe(TOKEN);
  });

  it.each([
    "",
    TOKEN,
    "https://",
    "https://example.jp/",
    "https://evil.example/login?token=a-B_9",
    "http://wynd.example/login?token=a-B_9",
    "https://wynd.example.evil.example/login?token=a-B_9",
    "https://wynd.example/stores/1?token=a-B_9",
    "https://wynd.example/login",
    "https://wynd.example/login?token=",
  ])("finds none in %j", (text) => {
    expect(loginTokenIn(text, APP)).toBeNull();
  });
});
