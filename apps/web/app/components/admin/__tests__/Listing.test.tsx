import type { ReportView } from "@repo/core/application/report/reportView";
import type { AdminStoreView } from "@repo/core/application/store/adminStoreView";
import type { StoreId } from "@repo/core/domain/shared/id";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { type ComponentProps, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  noticeText,
  renderInRouter,
} from "@/components/bookmark/__tests__/renderInRouter";
import { closeReportFn, manageStoreFn } from "../action";
import { Listing } from "../Listing";
import { listing } from "./stores";

vi.mock("../action", () => ({
  manageStoreFn: vi.fn(),
  closeReportFn: vi.fn(),
}));

const onLeave = vi.fn();
const onTask = vi.fn();
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const report = {
  id: "r",
  storeId: "s",
  kind: "wrongInfo",
  createdAt: new Date("2026-12-12T01:05:00Z"),
} as ReportView;

type Given = Partial<ComponentProps<typeof Listing>>;

/** What the server has by the time the screen loads again. */
let loadAgain = (_: AdminStoreView) => {};

function Work({ task: first = null, store: opened, ...given }: Given) {
  const [task, setTask] = useState(first);
  const [store, setStore] = useState(opened ?? listing());
  loadAgain = setStore;
  return (
    <Listing
      reports={[]}
      query=""
      found={null}
      onQuery={() => {}}
      {...given}
      store={store}
      task={task}
      onTask={(next) => {
        onTask(next);
        setTask(next);
      }}
      onLeave={() => {
        onLeave();
        setTask(null);
      }}
    />
  );
}
const show = (given: Given = {}) => renderInRouter(<Work {...given} />);
const button = (name: string) => {
  const found = screen.getAllByRole("button", { name });
  const last = found.at(-1);
  if (!last) throw new Error(name);
  return last;
};
const tap = async (...names: string[]) => {
  for (const name of names) await act(async () => button(name).click());
};
const buttons = () =>
  screen.queryAllByRole("button").map(({ textContent }) => textContent);
const answer = (kind: string) =>
  vi.mocked(manageStoreFn).mockResolvedValue({ kind } as never);
const sent = () =>
  vi.mocked(manageStoreFn).mock.calls.map(([options]) => options?.data);
const write = (name: string, value: string) =>
  fireEvent.change(screen.getByRole("textbox", { name }), {
    target: { value },
  });
const alerts = () =>
  screen.queryAllByRole("alert").map(({ textContent }) => textContent);

const opened = { storeId: "s", version: 3 };

describe("what can be done next", () => {
  const cases: [string, Partial<AdminStoreView>, string[]][] = [
    [
      "confirmation",
      { state: "awaitingConfirmation" },
      ["登録しない", "登録する"],
    ],
    [
      "an address",
      { state: "awaitingAddress", address: null },
      ["登録しない", "入力して登録"],
    ],
    [
      "a review",
      { awaitingReview: true },
      ["レビュー済みにする", "編集してレビュー済みにする"],
    ],
    ["nothing", {}, ["お店をまとめる"]],
    ["nothing, verified", { verified: true }, ["本人確認を外す"]],
    ["nothing, closed", { state: "closed" }, ["営業中に戻す"]],
    [
      "nothing, closed and verified",
      { state: "closed", verified: true },
      ["営業中に戻す", "本人確認を外す"],
    ],
    ["nothing, withdrawn", { state: "withdrawn" }, []],
    ["nothing, rejected", { state: "rejected" }, ["キャンセル", "登録する"]],
  ];
  it.each(cases)("fits a store that waits for %s", async (_, given, names) => {
    await show({ store: listing(given) });
    expect(buttons().slice(-names.length || Number.POSITIVE_INFINITY)).toEqual(
      names,
    );
  });
});

describe("a change", () => {
  it.each([
    ["登録しない", ["掲載の変更", "登録しない"], { action: "reject" }],
    ["閉店にする", ["掲載の変更", "閉店にする"], { action: "close" }],
    [
      "外す",
      ["リンクを管理", "公式サイトを外す"],
      { action: "removeLink", url: "https://mizune.example" },
    ],
  ])("is only made once it is confirmed: %s", async (confirm, steps, data) => {
    answer("Rejected");
    await show();
    await tap(...steps, "キャンセル");
    expect(sent()).toEqual([]);
    await tap(...steps, confirm);
    expect(sent()).toEqual([{ ...opened, ...data }]);
  });

  it("is sent once, as of the version that is shown", async () => {
    let finish = (_: unknown) => {};
    vi.mocked(manageStoreFn).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }) as never,
    );
    await show({ store: listing({ awaitingReview: true }) });
    await tap("レビュー済みにする", "レビュー済みにする");
    expect(button("レビュー済みにする").getAttribute("aria-busy")).toBe("true");
    await act(async () => finish({ kind: "Reviewed" }));
    expect(sent()).toEqual([{ ...opened, action: "review", facts: null }]);
    expect(noticeText()).toBe("");
  });

  it.each([
    ["VersionConflict", {}, "ほかの人が情報を更新しました再読み込み"],
    ["Conflict", {}, "ほかの人が情報を更新しました再読み込み"],
    ["NotFound", {}, "ほかの人が情報を更新しました再読み込み"],
    ["NotRemovable", {}, "本人確認に使ったリンクは外せません閉じる"],
    ["NotClosable", {}, "掲載をやめたお店は閉店にできません閉じる"],
    [
      "NotRejectable",
      { verified: true },
      "本人確認済みのお店は登録を外せません閉じる",
    ],
    [
      "NotRejectable",
      { state: "withdrawn" as const },
      "掲載をやめたお店は登録を外せません閉じる",
    ],
  ])("tells why it was not made: %s", async (kind, given, notice) => {
    answer(kind);
    await show({ store: listing(given) });
    await tap("掲載の変更", "閉店にする", "閉店にする");
    expect(noticeText()).toBe(notice);
  });

  it.each([
    ["Closed", 1],
    ["NotFound", 0],
    ["VersionConflict", 0],
    ["Conflict", 0],
  ])("loads the store again, unless someone else has changed it: %s", async (kind, times) => {
    answer(kind);
    const router = await show();
    const load = vi.spyOn(router, "invalidate");
    await tap("掲載の変更", "閉店にする", "閉店にする");
    expect(load).toHaveBeenCalledTimes(times);
  });

  it("tells of a failure", async () => {
    vi.mocked(manageStoreFn).mockRejectedValue(new Error("offline"));
    await show({ store: listing({ state: "closed" }) });
    await tap("営業中に戻す");
    expect(noticeText()).toBe("お店を更新できませんでした再読み込み");
  });

  it("is not even asked for where an admin may not make it", async () => {
    await show({ store: listing({ verified: true, removable: false }) });
    await tap("掲載の変更", "登録しない");
    expect(noticeText()).toBe("本人確認済みのお店は登録を外せません閉じる");
    await tap("掲載の変更", "お店をまとめる");
    expect(noticeText()).toBe("本人確認済みのお店は移せません閉じる");
    expect(onTask).not.toHaveBeenCalled();
    expect(sent()).toEqual([]);
  });

  it("does not offer to remove the only link", async () => {
    const [only] = listing().links;
    if (!only) throw new Error("No link");
    await show({ store: listing({ links: [only] }) });
    await tap("リンクを管理");
    expect(screen.queryByRole("button", { name: /外す$/ })).toBeNull();
  });
});

describe("a report", () => {
  it.each([
    ["処理済みにする", "resolve", "Resolved"],
    ["対応しない", "dismiss", "Dismissed"],
  ])("is closed by %s", async (label, how, kind) => {
    vi.mocked(closeReportFn).mockResolvedValue({ kind } as never);
    await show({ reports: [report] });
    expect(screen.getByText("12月12日 10:05")).toBeDefined();
    await tap(label, "キャンセル");
    expect(closeReportFn).not.toHaveBeenCalled();
    await tap(label, label);
    expect(vi.mocked(closeReportFn).mock.calls).toEqual([
      [{ data: { reportId: "r", how } }],
    ]);
    expect(noticeText()).toBe("");
  });

  it("goes away at once, and tells that someone else closed it", async () => {
    let finish = (_: unknown) => {};
    vi.mocked(closeReportFn).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }) as never,
    );
    await show({ reports: [report] });
    await tap("処理済みにする", "処理済みにする");
    expect(screen.queryByText("情報が違う")).toBeNull();
    await act(async () => finish({ kind: "AlreadyClosed" }));
    expect(noticeText()).toBe("この報告はすでに処理されています閉じる");
  });
});

describe("the facts", () => {
  const facts = {
    name: "喫茶 水音",
    address: "京都府京都市中京区木屋町通三条下る12",
    category: "cafe",
  };

  it.each([
    ["edit", "保存する", "Updated"],
    ["review", "レビュー済みにする", "Reviewed"],
    ["register", "登録する", "Registered"],
  ] as const)("are sent for %s, which then ends", async (task, label, kind) => {
    answer(kind);
    await show({ task });
    write("店名", "喫茶 みずね");
    await tap(label);
    expect(sent()).toEqual([
      { ...opened, action: task, facts: { ...facts, name: "喫茶 みずね" } },
    ]);
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it("have to be there, and the category to be chosen", async () => {
    answer("Registered");
    await show({
      task: "register",
      store: listing({
        state: "awaitingAddress",
        name: null,
        address: null,
        category: "other",
      }),
    });
    await tap("登録する");
    expect(alerts()).toEqual([
      "店名を入力してください。",
      "住所が見つかりません。番地まで入力してください。",
      "登録にはカテゴリーが必要です。",
    ]);
    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "店名" }),
    );
    write("店名", facts.name);
    write("住所", facts.address);
    await tap("カテゴリーを選択");
    await act(async () =>
      screen.getByRole("radio", { name: "カフェ・スイーツ" }).click(),
    );
    await tap("決定", "登録する");
    expect(alerts()).toEqual([]);
    expect(sent()).toEqual([{ ...opened, action: "register", facts }]);
  });

  it.each([
    [
      "AddressNotFound",
      "住所が見つかりません。番地まで入力してください。",
      "保存する",
    ],
    ["InvalidAddress", "住所を1行で入力してください。", "保存する"],
    [
      "DirectoryUnavailable",
      "位置を確認できません。時間をおいてお試しください。",
      "もう一度試す",
    ],
    ["InvalidName", "店名は100文字以内の1行で入力してください。", "保存する"],
  ])("stay after %s", async (kind, message, label) => {
    answer(kind);
    const router = await show({ task: "edit" });
    const load = vi.spyOn(router, "invalidate");
    write("住所", "京都市");
    await tap("保存する");
    expect(alerts()).toEqual([message]);
    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: "住所" }).value,
    ).toBe("京都市");
    expect(button(label)).toBeDefined();
    expect(load).not.toHaveBeenCalled();
    expect(onLeave).not.toHaveBeenCalled();
    expect(noticeText()).toBe("");
  });

  it.each([
    ["edit", "保存する"],
    ["review", "レビュー済みにする"],
    ["register", "登録する"],
  ] as const)("start anew for %s with what someone else changed, and never undo it", async (task, label) => {
    answer("VersionConflict");
    const router = await show({ task });
    vi.spyOn(router, "invalidate").mockImplementation(async () =>
      loadAgain(listing({ version: 4, name: "水音 改", category: "bar" })),
    );
    write("住所", "京都市中京区1");
    await tap(label);
    expect(noticeText()).toBe("ほかの人が情報を更新しました再読み込み");
    const typed = (name: string) =>
      screen.getByRole<HTMLInputElement>("textbox", { name }).value;
    expect(typed("住所")).toBe("京都市中京区1");
    await tap("再読み込み");
    expect(typed("店名")).toBe("水音 改");
    expect(typed("住所")).toBe(facts.address);
    write("住所", "京都市中京区1");
    await tap(label);
    expect(sent().at(-1)).toEqual({
      storeId: "s",
      version: 4,
      action: task,
      facts: { name: "水音 改", address: "京都市中京区1", category: "bar" },
    });
  });

  it("tell from the start what is missing for a store that was turned down", async () => {
    answer("MissingFacts");
    await show({
      store: listing({
        state: "rejected",
        name: null,
        address: null,
        category: "other",
      }),
    });
    await tap("登録する");
    expect(alerts()).toEqual([
      "店名を入力してください。",
      "住所が見つかりません。番地まで入力してください。",
      "登録にはカテゴリーが必要です。",
    ]);
  });

  it("are asked for when a store can't be registered without them", async () => {
    answer("MissingFacts");
    await show({ store: listing({ state: "awaitingConfirmation" }) });
    await tap("登録する");
    expect(onTask.mock.calls).toEqual([["register"]]);
    expect(
      screen.getByRole("heading", { level: 1, name: "Add a place" }),
    ).toBeDefined();
  });
});

describe("the focus", () => {
  const title = () => document.activeElement?.textContent;
  const press = async (...names: string[]) => {
    for (const name of names) {
      await act(async () => {
        button(name).focus();
        button(name).click();
      });
    }
  };

  it.each([
    ["登録する", { state: "awaitingConfirmation" }, "掲載中"],
    ["営業中に戻す", { state: "closed" }, "掲載中"],
  ] as const)("goes to the title after %s, and the state is told", async (label, given, state) => {
    answer("Done");
    const router = await show({ store: listing(given) });
    vi.spyOn(router, "invalidate").mockImplementation(async () =>
      loadAgain(listing({ version: 4 })),
    );
    await press(label);
    expect(title()).toBe("Listing review");
    expect(document.querySelector("[aria-live=polite]")?.textContent).toBe(
      state,
    );
  });

  it("does not pass to the next step that takes the place of the last one", async () => {
    answer("Done");
    const router = await show({ store: listing({ verified: true }) });
    vi.spyOn(router, "invalidate").mockImplementation(async () =>
      loadAgain(listing({ version: 4 })),
    );
    await press("本人確認を外す");
    await tap("外す");
    expect(buttons()).toContain("お店をまとめる");
    expect(title()).toBe("Listing review");
  });

  it("goes to the title of a step, and back", async () => {
    await show();
    await press("お店をまとめる");
    expect(title()).toBe("Merge places");
    cleanup();
    await show();
    await press(
      "京都府京都市中京区木屋町通三条下る12 店名・住所・カテゴリーを編集",
    );
    expect(title()).toBe("Edit details");
    await press("キャンセル");
    expect(title()).toBe("Listing review");
  });

  it("goes to the title after a report is closed", async () => {
    let finish = (_: unknown) => {};
    vi.mocked(closeReportFn).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }) as never,
    );
    await show({ reports: [report] });
    await press("処理済みにする", "処理済みにする");
    expect(title()).toBe("Listing review");
    await act(async () => finish({ kind: "Resolved" }));
  });

  it("stays where it is when that is still there", async () => {
    await show({ store: listing({ verified: true, removable: false }) });
    await press("掲載の変更");
    await tap("お店をまとめる");
    expect(document.activeElement).toBe(button("掲載の変更"));
  });
});

describe("merging", () => {
  const other = (n: number) =>
    listing({ id: `t${n}` as StoreId, name: `正しい店 ${n}`, version: 7 });
  const merge = (stores: AdminStoreView[]) =>
    show({ task: "merge", query: "店", found: { query: "店", stores } });

  it("needs a choice among several stores", async () => {
    answer("Merged");
    await merge([listing(), other(1), other(2)]);
    expect(screen.getAllByRole("radio")).toHaveLength(2);
    expect(button("このお店にまとめる")).toHaveProperty("disabled", true);
    await act(async () =>
      screen.getByRole("radio", { name: "正しい店 2" }).click(),
    );
    await tap("このお店にまとめる");
    expect(
      screen.getByText(
        "「喫茶 水音」のリンクと保存を「正しい店 2」に移します。",
      ),
    ).toBeDefined();
    await tap("まとめる");
    expect(sent()).toEqual([
      { ...opened, action: "merge", targetId: "t2", targetVersion: 7 },
    ]);
  });

  it("takes the only store that is found", async () => {
    answer("TargetNotFound");
    await merge([other(1)]);
    await tap("このお店にまとめる", "まとめる");
    expect(noticeText()).toBe("まとめる先が見つかりません選び直す");
    await tap("選び直す");
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
  });

  it("does not merge a store into itself", async () => {
    await merge([listing()]);
    await tap("このお店にまとめる");
    expect(noticeText()).toBe("同じお店にはまとめられません選び直す");
    expect(sent()).toEqual([]);
  });
});
