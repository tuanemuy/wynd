import type { MySave } from "@repo/core/application/bookmark/listMySaves";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppServerError } from "@/presentation/errorResponse";
import { saveStoreByUrlFn } from "../action";
import { UrlSave } from "../UrlSave";
import { noticeText, renderInRouter } from "./renderInRouter";

vi.mock("../action", () => ({ saveStoreByUrlFn: vi.fn() }));

const onClose = vi.fn(async () => {});
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const URL = "https://instagram.com/kissa.mizune";
const open = (initialUrl = "") =>
  renderInRouter(<UrlSave open initialUrl={initialUrl} onClose={onClose} />);
const field = (name = "お店のSNS・サイトのURL") =>
  screen.getByRole<HTMLInputElement>("textbox", { name });
const write = (value: string, name?: string) =>
  fireEvent.change(field(name), { target: { value } });
const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name });
const tap = (name: string) => act(async () => button(name).click());
const answer = (result: unknown) =>
  vi.mocked(saveStoreByUrlFn).mockResolvedValue(result as never);

const store: MySave["store"] = {
  name: "喫茶 水音",
  category: "cafe",
  link: URL,
  address: null,
  location: null,
  iconUrl: null,
  photoUrl: null,
  verified: false,
  status: "listed",
};

it("opens the page of a store that has one", async () => {
  answer({ kind: "Saved", storeId: "s", created: true, isPublic: true });
  localStorage.setItem("wynd.lastRange", "35,139,34,138,36,140");
  const router = await open();
  expect(button("保存する").disabled).toBe(true);
  write(URL);
  write("水音", "店名（任意）");
  write("京都市", "住所（任意）");
  await tap("保存する");
  expect(vi.mocked(saveStoreByUrlFn).mock.calls).toEqual([
    [
      {
        data: {
          url: URL,
          name: "水音",
          address: "京都市",
          near: { lat: 35, lng: 139 },
        },
        signal: expect.any(AbortSignal),
      },
    ],
  ]);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(router.state.location.pathname).toBe("/stores/s");
  expect(noticeText()).toBe("");
});

it("opens the saves for a store without a page", async () => {
  answer({ kind: "Saved", storeId: "s", created: true, isPublic: false });
  const router = await open(URL);
  await tap("保存する");
  expect(router.state.location.pathname).toBe("/saves");
  expect(noticeText()).toBe("自分のリストに保存しました閉じる");
});

it("sends once however often it is submitted, and can't be closed meanwhile", async () => {
  let resolve: (result: unknown) => void = () => {};
  vi.mocked(saveStoreByUrlFn).mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }) as never,
  );
  await open(URL);
  const form = field().form as HTMLFormElement;
  await act(async () => {
    fireEvent.submit(form);
    fireEvent.submit(form);
  });
  expect(saveStoreByUrlFn).toHaveBeenCalledTimes(1);
  expect(button("保存中…").getAttribute("aria-busy")).toBe("true");
  expect(screen.queryByRole("button", { name: "閉じる" })).toBeNull();
  expect(field().readOnly).toBe(true);
  await act(async () => resolve({ kind: "Conflict" }));
  expect(button("もう一度保存する")).toBeDefined();
  expect(screen.getAllByRole("button", { name: "閉じる" })).toHaveLength(2);
});

it("says what is wrong with the URL until it is changed", async () => {
  answer({ kind: "InvalidUrl" });
  await open("喫茶");
  await tap("保存する");
  expect(screen.getByRole("alert").textContent).toBe(
    "お店の公式SNSかサイトのURLを入力してください。",
  );
  expect(field().getAttribute("aria-invalid")).toBe("true");
  expect(field().value).toBe("喫茶");
  expect(document.activeElement).toBe(field());
  write("喫茶店", "店名（任意）");
  expect(screen.queryByRole("alert")).not.toBeNull();
  write(URL);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(field().getAttribute("aria-invalid")).toBe("false");
});

it.each([
  [
    "no connection",
    () => Promise.reject(new TypeError("Failed to fetch")),
    "通信できません。入力内容は残っています。",
  ],
  [
    "a failure of the server",
    () =>
      Promise.reject(
        new AppServerError({ kind: "system", code: "a", message: "b" }),
      ),
    "保存できませんでした。入力内容は残っています。",
  ],
  [
    "a conflict",
    async () => ({ kind: "Conflict" }),
    "保存できませんでした。入力内容は残っています。",
  ],
  ...["TooManyIntakes", "TooManyGuests"].map(
    (kind) =>
      [
        kind,
        async () => ({ kind }),
        "続けて保存できません。少し待ってお試しください。",
      ] as const,
  ),
] as const)("keeps the input after %s", async (_, result, message) => {
  vi.mocked(saveStoreByUrlFn).mockImplementation(result as never);
  await open(URL);
  write("水音", "店名（任意）");
  await tap("保存する");
  expect(noticeText()).toBe(`${message}閉じる`);
  expect(field().value).toBe(URL);
  expect(field("店名（任意）").value).toBe("水音");
  expect(onClose).not.toHaveBeenCalled();
  answer({ kind: "Saved", storeId: "s", created: true, isPublic: true });
  await tap("もう一度保存する");
  expect(onClose).toHaveBeenCalledTimes(1);
});

it("shows a store that is saved already, and leads to its page", async () => {
  answer({ kind: "AlreadySaved", storeId: "s", isPublic: true, store });
  const router = await open(URL);
  await tap("保存する");
  expect(
    screen.getByRole("dialog", { name: "すでに保存済みです" }).textContent,
  ).toContain("保存済み喫茶 水音@kissa.mizune");
  // What had the focus is gone.
  expect(document.activeElement?.textContent).toBe("すでに保存済みです");
  expect(router.state.location.pathname).toBe("/");
  await tap("お店のページを開く");
  expect(router.state.location.pathname).toBe("/stores/s");
});

it("leads to the saves for a saved store without a page", async () => {
  answer({
    kind: "AlreadySaved",
    storeId: "s",
    isPublic: false,
    store: {
      ...store,
      name: null,
      link: "https://www.a.example/b",
      status: "awaiting",
    },
  });
  const router = await open(URL);
  await tap("保存する");
  expect(screen.getByRole("dialog").textContent).toContain(
    "a.examplea.example/b",
  );
  await tap("保存を見る");
  expect(router.state.location.pathname).toBe("/saves");
});

it.each([
  "周辺に戻る",
  "閉じる",
])("goes to the nearby screen from a store that can't be saved (%s)", async (name) => {
  answer({ kind: "NotSavable", link: URL });
  const router = await open(URL);
  await act(() => router.navigate({ to: "/visits" }));
  await tap("保存する");
  expect(
    screen.getByRole("dialog", { name: "保存できません" }).textContent,
  ).toContain("掲載終了instagram.com@kissa.mizune");
  expect(document.activeElement?.textContent).toBe("保存できません");
  await tap(name);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(router.state.location.pathname).toBe("/");
});
