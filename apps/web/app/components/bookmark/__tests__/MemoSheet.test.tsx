import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setMemoFn } from "../action";
import { MemoSheet } from "../MemoSheet";
import { renderInRouter } from "./renderInRouter";

vi.mock("../action", () => ({ setMemoFn: vi.fn() }));

const onClose = vi.fn();
const onNotice = vi.fn();
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const open = (memo: string | null) =>
  renderInRouter(
    <MemoSheet
      target={{ storeId: "s", name: "喫茶 水音", memo }}
      onClose={onClose}
      onNotice={onNotice}
    />,
  );
const field = () =>
  screen.getByRole<HTMLTextAreaElement>("textbox", { name: "喫茶 水音" });
const write = (value: string) =>
  fireEvent.change(field(), { target: { value } });
const tap = (name: string) =>
  act(async () => screen.getByRole("button", { name }).click());

it("keeps the memo and closes", async () => {
  vi.mocked(setMemoFn).mockResolvedValue({ kind: "Updated" });
  await open(null);
  expect(screen.queryByRole("button", { name: "メモを消す" })).toBeNull();
  write("窓際の席で");
  await tap("保存する");
  expect(vi.mocked(setMemoFn).mock.calls).toEqual([
    [{ data: { storeId: "s", memo: "窓際の席で" } }],
  ]);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onNotice.mock.calls).toEqual([[null]]);
});

it.each([
  [
    "窓際で\n土曜に",
    "改行を削除して、1行で入力してください。",
    "窓際で↵土曜に",
  ],
  ["あ".repeat(101), "100文字以内で入力してください。", "あ".repeat(101)],
])("says how to correct a memo that is refused, and keeps it", async (memo, message, shown) => {
  vi.mocked(setMemoFn).mockResolvedValue({ kind: "InvalidMemo" });
  await open("前のメモ");
  write(memo);
  await tap("保存する");
  expect(screen.getByRole("alert").textContent).toBe(message);
  expect(vi.mocked(setMemoFn).mock.calls).toEqual([
    [{ data: { storeId: "s", memo } }],
  ]);
  expect(field().value).toBe(shown);
  expect(field().getAttribute("aria-invalid")).toBe("true");
  expect(onClose).not.toHaveBeenCalled();
});

it.each([
  ["a conflict", () => Promise.resolve({ kind: "Conflict" })],
  ["no connection", () => Promise.reject(new Error("down"))],
])("keeps the text after %s", async (_, answer) => {
  vi.mocked(setMemoFn).mockImplementation(answer as never);
  await open(null);
  write("窓際");
  await tap("保存する");
  expect(screen.getByRole("alert").textContent).toBe(
    "メモを保存できませんでした。もう一度お試しください。",
  );
  expect(field().value).toBe("窓際");
  expect(onClose).not.toHaveBeenCalled();
});

it("takes the memo away, by the button or as a blank text", async () => {
  vi.mocked(setMemoFn).mockResolvedValue({ kind: "Updated" });
  await open("窓際");
  await tap("メモを消す");
  write("  ");
  await tap("保存する");
  expect(vi.mocked(setMemoFn).mock.calls).toEqual([
    [{ data: { storeId: "s", memo: "" } }],
    [{ data: { storeId: "s", memo: "  " } }],
  ]);
  expect(onNotice.mock.calls.map(([notice]) => notice?.message)).toEqual([
    "メモを消しました",
    "メモを消しました",
  ]);
});

it("closes and says so when the save is gone", async () => {
  vi.mocked(setMemoFn).mockResolvedValue({ kind: "NotSaved" });
  await open("窓際");
  await tap("保存する");
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onNotice.mock.calls[0]?.[0].message).toBe(
    "別の端末で保存が外されました",
  );
});

it("is sent with Enter, but not while Japanese is being typed", async () => {
  vi.mocked(setMemoFn).mockResolvedValue({ kind: "Updated" });
  await open("窓際");
  const composing = new KeyboardEvent("keydown", {
    key: "Enter",
    bubbles: true,
  });
  // happy-dom leaves it out.
  Object.defineProperty(composing, "isComposing", { value: true });
  await act(async () => {
    field().dispatchEvent(composing);
  });
  expect(setMemoFn).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent.keyDown(field(), { key: "Enter" });
  });
  expect(setMemoFn).toHaveBeenCalledTimes(1);
});
