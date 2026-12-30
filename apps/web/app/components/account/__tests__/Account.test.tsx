import {
  act,
  cleanup,
  configure,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  noticeText,
  renderInRouter,
} from "@/components/bookmark/__tests__/renderInRouter";
import { Account } from "../Account";
import { completeLoginFn, logoutFn, requestLoginLinkFn } from "../action";
import { readLoginRequest, rememberLoginRequest } from "../loginRequest";
import { OpenLink } from "../OpenLink";
import type { Profile } from "../profile";

vi.mock("../action", () => ({
  requestLoginLinkFn: vi.fn(),
  completeLoginFn: vi.fn(),
  logoutFn: vi.fn(),
}));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  localStorage.clear();
});

const PROFILE: Profile = {
  email: "aoi@example.jp",
  saveCount: 3,
  visitCount: 5,
  memoCount: 2,
  area: "京都市中京区",
};
const ORIGIN = window.location.origin;
const heading = { current: null };

const open = (profile: Profile | null = null, linkFailed = false) =>
  renderInRouter(
    <Account profile={profile} linkFailed={linkFailed} heading={heading} />,
  );
const button = (name: string) => screen.getByRole("button", { name });
const tap = (name: string) => act(async () => button(name).click());
const field = (name: string) =>
  screen.getByRole<HTMLInputElement>("textbox", { name });
const write = (name: string, value: string) =>
  fireEvent.change(field(name), { target: { value } });
const title = () => screen.getByRole("heading", { level: 2 }).textContent;

const MAIL = "メールアドレス";
const LINK = "ログイン用のリンク";
const SEND = "ログイン用のリンクを送る";
const SEND_AGAIN = "リンクを送り直す";
const PASTE = "ログイン用のリンクを貼り付ける";

it("sends the link, and tells where it went", async () => {
  vi.mocked(requestLoginLinkFn).mockResolvedValue({ kind: "Sent" });
  await open();
  expect(button(SEND)).toHaveProperty("disabled", true);
  write(MAIL, "aoi@example.jp");
  await tap(SEND);
  expect(vi.mocked(requestLoginLinkFn).mock.calls).toMatchObject([
    [{ data: { email: "aoi@example.jp" } }],
  ]);
  expect(title()).toBe("Check your email");
  expect(document.body.textContent).toContain(
    "aoi@example.jp にリンクを送りました。",
  );
  expect(readLoginRequest()).toBe("aoi@example.jp");
});

it("sends once while the answer is awaited", async () => {
  let answer = (_: { kind: "Sent" }) => {};
  vi.mocked(requestLoginLinkFn).mockReturnValue(
    new Promise((resolve) => {
      answer = resolve;
    }) as never,
  );
  await open();
  write(MAIL, "aoi@example.jp");
  await act(async () => {
    button(SEND).click();
    button(SEND).click();
  });
  expect(button("送信中…").getAttribute("aria-busy")).toBe("true");
  expect(field(MAIL).readOnly).toBe(true);
  expect(screen.queryByRole("button", { name: PASTE })).toBeNull();
  await act(async () => answer({ kind: "Sent" }));
  expect(requestLoginLinkFn).toHaveBeenCalledTimes(1);
});

it("says that an email is wrong, and keeps it", async () => {
  vi.mocked(requestLoginLinkFn).mockResolvedValue({ kind: "InvalidEmail" });
  await open();
  write(MAIL, "aoi@");
  await tap(SEND);
  expect(screen.getByRole("alert").textContent).toBe(
    "正しいメールアドレスを入力してください。",
  );
  expect(field(MAIL).value).toBe("aoi@");
  expect(field(MAIL).getAttribute("aria-invalid")).toBe("true");
  expect(document.activeElement).toBe(field(MAIL));
  write(MAIL, "aoi@example.jp");
  expect(screen.queryByRole("alert")).toBeNull();
});

it.each([
  ["the mail service", () => Promise.resolve({ kind: "MailUnavailable" })],
  ["the limit", () => Promise.resolve({ kind: "TooManyMails" })],
  ["the connection", () => Promise.reject(new Error("down"))],
])("says that the mail failed because of %s", async (_, answer) => {
  vi.mocked(requestLoginLinkFn).mockImplementation(answer as never);
  await open();
  write(MAIL, "aoi@example.jp");
  await tap(SEND);
  expect(title()).toBe("Couldn’t send email");
  expect(field(MAIL).value).toBe("aoi@example.jp");
  vi.mocked(requestLoginLinkFn).mockResolvedValue({ kind: "Sent" });
  await tap(SEND_AGAIN);
  expect(title()).toBe("Check your email");
});

it("takes the focus to the heading of the form that comes next", async () => {
  vi.mocked(requestLoginLinkFn).mockResolvedValue({ kind: "Sent" });
  vi.mocked(completeLoginFn).mockResolvedValue({ kind: "LinkUsed" });
  const focused = () => document.activeElement?.textContent;
  await open();
  expect(document.activeElement).toBe(document.body);
  await tap(PASTE);
  expect(focused()).toBe("Check your email");
  await tap(SEND_AGAIN);
  expect(focused()).toBe("Sync your records");
  write(MAIL, "aoi@example.jp");
  await tap(SEND);
  expect(focused()).toBe("Check your email");
  write(LINK, `${ORIGIN}/login?token=used`);
  await tap("ログイン");
  expect(focused()).toBe("Invalid link");
});

it("leaves the focus alone when it opens where the link is pasted", async () => {
  rememberLoginRequest("aoi@example.jp");
  await open();
  expect(document.activeElement).toBe(document.body);
});

/** An operation that ends when the test says so: an endless one would hold the next. */
const held = <T,>(answer: T) => {
  let release = () => {};
  const promise = new Promise<T>((resolve) => {
    release = () => resolve(answer);
  });
  return { promise, release };
};
const twice = (control: HTMLElement) =>
  act(async () => {
    control.click();
    control.click();
  });

it("logs in once, however often it is pressed", async () => {
  const { promise, release } = held({ kind: "LoggedIn" as const });
  vi.mocked(completeLoginFn).mockReturnValue(promise as never);
  await open();
  await tap(PASTE);
  write(LINK, `${ORIGIN}/login?token=abc`);
  await twice(button("ログイン"));
  await act(async () => release());
  expect(completeLoginFn).toHaveBeenCalledTimes(1);
});

it("logs out once, however often it is pressed", async () => {
  const { promise, release } = held({ kind: "LoggedOut" as const });
  vi.mocked(logoutFn).mockReturnValue(promise as never);
  await open(PROFILE);
  await tap("ログアウト");
  const dialog = within(screen.getByRole("alertdialog"));
  await twice(dialog.getByRole("button", { name: "ログアウト" }));
  await act(async () => release());
  expect(logoutFn).toHaveBeenCalledTimes(1);
});

it("tells that the device is logged in already", async () => {
  vi.mocked(requestLoginLinkFn).mockResolvedValue({ kind: "AlreadyMember" });
  await open();
  write(MAIL, "aoi@example.jp");
  await tap(SEND);
  expect(noticeText()).toContain("すでにログインしています");
});

it("comes back to where the link is pasted, until it is asked for again", async () => {
  rememberLoginRequest("aoi@example.jp");
  await open();
  expect(title()).toBe("Check your email");
  await tap(SEND_AGAIN);
  expect(field(MAIL).value).toBe("aoi@example.jp");
  expect(readLoginRequest()).toBeNull();
});

it("tells that the link of the mail can't be used, with the email it went to", async () => {
  rememberLoginRequest("aoi@example.jp");
  await open(null, true);
  expect(title()).toBe("Invalid link");
  expect(field(MAIL).value).toBe("aoi@example.jp");
  expect(button(SEND_AGAIN)).toHaveProperty("disabled", false);
});

it("logs in with a pasted link and opens the saves", async () => {
  vi.mocked(completeLoginFn).mockResolvedValue({ kind: "LoggedIn" });
  rememberLoginRequest("aoi@example.jp");
  const router = await open();
  write(LINK, ` ${ORIGIN}/login?token=abc `);
  await tap("ログイン");
  expect(vi.mocked(completeLoginFn).mock.calls).toMatchObject([
    [{ data: { token: "abc" } }],
  ]);
  expect(router.state.location.pathname).toBe("/saves");
  expect(readLoginRequest()).toBeNull();
});

it.each([
  ["another page", "https://example.jp/", 0],
  ["the link of another site", "https://evil.example/login?token=abc", 0],
  ["a link that was never sent", `${ORIGIN}/login?token=abc`, 1],
])("refuses %s, and keeps it", async (_, pasted, calls) => {
  vi.mocked(completeLoginFn).mockResolvedValue({ kind: "LinkNotFound" });
  await open();
  await tap(PASTE);
  write(LINK, pasted);
  await tap("ログイン");
  expect(screen.getByRole("alert").textContent).toBe(
    "メールにあるログイン用のリンクを貼り直してください。",
  );
  expect(field(LINK).value).toBe(pasted);
  expect(completeLoginFn).toHaveBeenCalledTimes(calls);
});

it.each([
  "LinkExpired",
  "LinkUsed",
] as const)("asks for a new link after %s", async (kind) => {
  vi.mocked(completeLoginFn).mockResolvedValue({ kind });
  rememberLoginRequest("aoi@example.jp");
  await open();
  write(LINK, `${ORIGIN}/login?token=abc`);
  await tap("ログイン");
  expect(title()).toBe("Invalid link");
  expect(field(MAIL).value).toBe("aoi@example.jp");
  expect(readLoginRequest()).toBeNull();
});

it("keeps the pasted link where there is no connection", async () => {
  vi.mocked(completeLoginFn).mockRejectedValue(new Error("down"));
  await open();
  await tap(PASTE);
  write(LINK, `${ORIGIN}/login?token=abc`);
  await tap("ログイン");
  expect(noticeText()).toContain("通信できません");
  expect(field(LINK).value).toContain("token=abc");
});

it("shows the account and what it holds", async () => {
  const router = await open(PROFILE);
  const account = screen.getByRole("region", {
    name: "ログイン中のアカウント",
  });
  expect(account.textContent).toContain("aoi@example.jp");
  expect(account.textContent).toContain("保存3件チェックイン5回メモ2件");
  const saves = screen.getByRole("button", { name: /^保存したお店を見る/ });
  expect(saves.textContent).toContain("京都市中京区 \u00a0·\u00a0 3件");
  await act(async () => saves.click());
  expect(router.state.location.pathname).toBe("/saves");
});

it("tells an account whose link was opened again that it is logged in", async () => {
  await open(PROFILE, true);
  expect(noticeText()).toContain("すでにログインしています");
  expect(screen.queryByText("Invalid link")).toBeNull();
});

it("logs out once it is confirmed", async () => {
  vi.mocked(logoutFn).mockResolvedValue({ kind: "LoggedOut" });
  await open(PROFILE);
  await tap("ログアウト");
  await tap("キャンセル");
  expect(logoutFn).not.toHaveBeenCalled();
  await tap("ログアウト");
  const [, confirm] = screen.getAllByRole("button", { name: "ログアウト" });
  await act(async () => confirm?.click());
  expect(logoutFn).toHaveBeenCalledTimes(1);
});

it("says that the logout failed, and can repeat it", async () => {
  vi.mocked(logoutFn).mockRejectedValue(new Error("down"));
  await open(PROFILE);
  await tap("ログアウト");
  const [, confirm] = screen.getAllByRole("button", { name: "ログアウト" });
  await act(async () => confirm?.click());
  expect(noticeText()).toContain("ログアウトできませんでした");
  expect(button("ログアウト")).toBeTruthy();
});

const openLink = (token: string | null) =>
  renderInRouter(<OpenLink token={token} />);

it("logs in with the link that opened the screen, once", async () => {
  vi.mocked(completeLoginFn).mockResolvedValue({ kind: "LoggedIn" });
  // Its effects run twice, as they do in development.
  configure({ reactStrictMode: true });
  const router = await openLink("abc");
  configure({ reactStrictMode: false });
  expect(completeLoginFn).toHaveBeenCalledTimes(1);
  expect(router.state.location.pathname).toBe("/saves");
  expect(router.history.length).toBe(1);
});

it.each([
  "LinkExpired",
  "LinkUsed",
  "LinkNotFound",
] as const)("leaves for the account after %s", async (kind) => {
  vi.mocked(completeLoginFn).mockResolvedValue({ kind });
  const router = await openLink("abc");
  expect(router.state.location.href).toBe("/account?link=invalid");
  expect(router.history.length).toBe(1);
});

it("sends nothing without a token", async () => {
  const router = await openLink(null);
  expect(router.state.location.href).toBe("/account?link=invalid");
  expect(completeLoginFn).not.toHaveBeenCalled();
});

it("tries the link again after the connection failed", async () => {
  vi.mocked(completeLoginFn).mockRejectedValueOnce(new Error("down"));
  const router = await openLink("abc");
  expect(title()).toBe("Couldn’t log in");
  vi.mocked(completeLoginFn).mockResolvedValue({ kind: "LoggedIn" });
  await tap("再読み込み");
  expect(router.state.location.pathname).toBe("/saves");
});

it.each([
  ["logged in", PROFILE],
  ["not logged in", null],
])("leads to the privacy policy when %s", async (_, profile) => {
  await open(profile);
  expect(
    screen
      .getByRole("link", { name: "プライバシーポリシー" })
      .getAttribute("href"),
  ).toBe("/privacy");
});
