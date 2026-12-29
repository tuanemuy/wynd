import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  noticeText,
  renderInRouter,
} from "@/components/bookmark/__tests__/renderInRouter";
import { AddStore } from "../AddStore";
import { addStoreFn } from "../action";

vi.mock("../action", () => ({ addStoreFn: vi.fn() }));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const open = () => renderInRouter(<AddStore open onClose={() => {}} />);
const write = (value: string) =>
  fireEvent.change(screen.getByRole("textbox"), { target: { value } });
const tap = (name: string) =>
  act(async () => screen.getByRole("button", { name }).click());
const answer = (result: unknown) =>
  vi.mocked(addStoreFn).mockResolvedValue(result as never);

it.each([
  ["Created", ""],
  ["Existing", "登録済みのお店を開きます閉じる"],
])("opens the store: %s", async (kind, notice) => {
  answer({ kind, storeId: "x" });
  const router = await open();
  expect(screen.getByRole("button", { name: "お店を追加" })).toHaveProperty(
    "disabled",
    true,
  );
  write(" https://x.example ");
  await tap("お店を追加");
  expect(vi.mocked(addStoreFn).mock.calls).toEqual([
    [{ data: { url: "https://x.example" }, signal: expect.any(AbortSignal) }],
  ]);
  expect(router.state.location.pathname).toBe("/admin/stores/x");
  expect(noticeText()).toBe(notice);
});

it.each([
  [
    { kind: "InvalidUrl" },
    "https://maps.google.com/?q=水音",
    "地図や口コミサイトのURLは使えません。",
  ],
  [
    { kind: "InvalidUrl" },
    "喫茶 水音",
    "お店の公式SNSかサイトのURLを入力してください。",
  ],
  [
    { kind: "InvalidUrl" },
    "x.example",
    "お店の公式SNSかサイトのURLを入力してください。",
  ],
  [
    { kind: "InvalidUrl" },
    "ftp://x.example/a",
    "お店の公式SNSかサイトのURLを入力してください。",
  ],
  [
    { kind: "Conflict" },
    "https://x.example",
    "お店を追加できませんでした。もう一度お試しください。",
  ],
])("keeps what was typed after %o", async (result, typed, message) => {
  answer(result);
  await open();
  write(typed);
  await tap("お店を追加");
  expect(screen.getByRole("alert").textContent).toBe(message);
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe(typed);
  write(`${typed}a`);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("sends once, however often it is pressed", async () => {
  answer({ kind: "Conflict" });
  await open();
  write("https://x.example");
  const form = screen.getByRole("textbox").closest("form");
  if (!form) throw new Error("No form");
  await act(async () => {
    fireEvent.submit(form);
    fireEvent.submit(form);
  });
  expect(addStoreFn).toHaveBeenCalledTimes(1);
});
