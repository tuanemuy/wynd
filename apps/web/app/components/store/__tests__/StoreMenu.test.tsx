import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  noticeText,
  renderInRouter,
} from "@/components/bookmark/__tests__/renderInRouter";
import { submitReportFn } from "../action";
import { StoreMenu } from "../StoreMenu";

vi.mock("../action", () => ({ submitReportFn: vi.fn() }));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const tap = (name: string) =>
  act(async () => screen.getByRole("button", { name }).click());
const choose = (name: string) =>
  act(async () => screen.getByRole("radio", { name }).click());
const answer = (kind: string) =>
  vi.mocked(submitReportFn).mockResolvedValue({ kind } as never);
const open = async () => {
  await renderInRouter(<StoreMenu storeId="s" name="喫茶 水音" />);
  await tap("その他の操作");
  await tap("誤りを報告する");
};
const sheet = () => screen.queryByRole("dialog");

it("sends the kind that is chosen, once", async () => {
  let accept = (_: { kind: "Accepted" }) => {};
  vi.mocked(submitReportFn).mockReturnValue(
    new Promise((resolve) => {
      accept = resolve;
    }) as never,
  );
  await open();
  await choose("お店ではない");
  await tap("報告を送る");
  await tap("送信中…");
  await act(async () => accept({ kind: "Accepted" }));
  expect(vi.mocked(submitReportFn).mock.calls).toEqual([
    [{ data: { storeId: "s", kind: "notAStore" } }],
  ]);
  expect(sheet()).toBeNull();
  expect(noticeText()).toBe("ご報告ありがとうございます閉じる");
});

it("asks for a kind, and keeps the sheet open", async () => {
  answer("Accepted");
  await open();
  await tap("報告を送る");
  expect(submitReportFn).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toBe(
    "報告の種類を選んでください。",
  );
  await choose("閉店している");
  await tap("報告を送る");
  expect(sheet()).toBeNull();
});

it.each([
  "NotReportable",
  "NotFound",
])("offers to load the page again for %s", async (kind) => {
  answer(kind);
  await open();
  await choose("閉店している");
  await tap("報告を送る");
  expect(sheet()).toBeNull();
  expect(noticeText()).toBe("報告を送れませんでした再読み込み");
});

it.each([
  [
    "too many reports",
    () => answer("TooManyReports"),
    "続けて報告できません。少し待ってお試しください。",
  ],
  [
    "no connection",
    () => vi.mocked(submitReportFn).mockRejectedValue(new Error("offline")),
    "報告を送れませんでした。もう一度お試しください。",
  ],
])("keeps the choice after %s", async (_, prepare, message) => {
  prepare();
  await open();
  await choose("その他（重複登録など）");
  await tap("報告を送る");
  expect(screen.getByRole("alert").textContent).toBe(message);
  expect(
    screen.getByRole<HTMLInputElement>("radio", {
      name: "その他（重複登録など）",
    }).checked,
  ).toBe(true);
});

it.each([
  [/^店舗ページを編集/, "/owner?store=s"],
  ["周辺のお店を探す", "/"],
])("leads elsewhere: %s", async (name, href) => {
  const router = await renderInRouter(<StoreMenu storeId="s" name="水音" />);
  const go = vi.spyOn(router, "navigate").mockResolvedValue();
  await tap("その他の操作");
  await act(async () => screen.getByRole("button", { name }).click());
  const [[to] = []] = go.mock.calls;
  expect(to && router.buildLocation(to).href).toBe(href);
});
