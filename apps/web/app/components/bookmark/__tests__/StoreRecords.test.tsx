import { act, cleanup, screen } from "@testing-library/react";
import { Suspense, use, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { recordVisitFn, saveStoreFn, unsaveStoreFn } from "../action";
import {
  type MyRecord,
  MyVisitCount,
  RecordActions,
  StoreRecords,
} from "../StoreRecords";
import { noticeText, renderInRouter } from "./renderInRouter";

vi.mock("../action", () => ({
  saveStoreFn: vi.fn(),
  unsaveStoreFn: vi.fn(),
  recordVisitFn: vi.fn(),
  setMemoFn: vi.fn(),
}));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const show = (record: MyRecord | null) =>
  renderInRouter(
    <StoreRecords storeId="s" name="喫茶 水音" record={record}>
      <MyVisitCount />
      <RecordActions name="喫茶 水音" />
    </StoreRecords>,
  );
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const tap = (name: string | RegExp) => act(async () => button(name).click());

const SAVED: MyRecord = { visitCount: 0, memo: null };
const KEPT: MyRecord = { visitCount: 3, memo: "窓際の席で" };

it.each([
  [{ kind: "Saved" }, ""],
  [{ kind: "AlreadySaved" }, "すでに保存済みです保存を見る"],
  [{ kind: "NotSavable" }, "このお店は保存できません再読み込み"],
  [{ kind: "NotFound" }, "このお店は保存できません再読み込み"],
  [{ kind: "Conflict" }, "記録を更新できませんでした再読み込み"],
  [{ kind: "TooManyGuests" }, "記録を更新できませんでした再読み込み"],
])("saves the store: %o", async (result, message) => {
  vi.mocked(saveStoreFn).mockResolvedValue(result as never);
  await show(null);
  await tap("保存する");
  expect(vi.mocked(saveStoreFn).mock.calls).toEqual([
    [{ data: { storeId: "s" } }],
  ]);
  expect(noticeText()).toBe(message);
});

it.each([
  [
    { kind: "Visited", newlySaved: false, visitCount: 4 },
    "4回目のチェックインです履歴を見る",
  ],
  [
    { kind: "Visited", newlySaved: true, visitCount: 1 },
    "保存してチェックインしました履歴を見る",
  ],
  // The visit was kept, but its count did not load.
  [
    { kind: "Visited", newlySaved: false, visitCount: null },
    "4回目のチェックインです履歴を見る",
  ],
  [{ kind: "NotSavable" }, "記録を更新できませんでした再読み込み"],
  [{ kind: "Conflict" }, "記録を更新できませんでした再読み込み"],
])("records a visit: %o", async (result, message) => {
  vi.mocked(recordVisitFn).mockResolvedValue(result as never);
  await show(KEPT);
  await tap("チェックイン");
  expect(noticeText()).toBe(message);
});

it.each([
  [{ kind: "Unsaved" }, "保存を解除しました閉じる"],
  [{ kind: "NotSaved" }, "別の端末で保存が外されました再読み込み"],
  [{ kind: "Conflict" }, "記録を更新できませんでした再読み込み"],
])("takes the save away without a question when nothing else goes with it: %o", async (result, message) => {
  vi.mocked(unsaveStoreFn).mockResolvedValue(result as never);
  await show(SAVED);
  await tap(/^保存済み/);
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(noticeText()).toBe(message);
});

it.each([
  [KEPT, "「喫茶 水音」のチェックイン3件とメモも削除されます。"],
  [
    { visitCount: 1, memo: null },
    "「喫茶 水音」のチェックイン1件も削除されます。",
  ],
  [{ visitCount: 0, memo: "窓際" }, "「喫茶 水音」のメモも削除されます。"],
])("asks before the visits and the memo are lost: %o", async (record, text) => {
  vi.mocked(unsaveStoreFn).mockResolvedValue({ kind: "Unsaved" });
  await show(record);
  await tap(/^保存済み/);
  expect(screen.getByRole("alertdialog").textContent).toContain(text);
  await tap("キャンセル");
  expect(unsaveStoreFn).not.toHaveBeenCalled();

  await tap(/^保存済み/);
  await tap("保存を解除");
  expect(unsaveStoreFn).toHaveBeenCalledTimes(1);
});

it("shows the change at once, takes no second one, and takes it back on a failure", async () => {
  let fail = (_: Error) => {};
  vi.mocked(recordVisitFn).mockReturnValue(
    new Promise((_, reject) => {
      fail = reject;
    }) as never,
  );
  await show(null);
  await tap("チェックイン");
  expect(screen.getByText("1回チェックイン")).toBeTruthy();
  expect(button(/^保存済み/).getAttribute("aria-busy")).toBe("true");
  await tap("チェックイン");
  await tap(/^保存済み/);
  await tap("保存を解除");
  await act(async () => fail(new Error("down")));
  // A second record would only have waited for the first one.
  expect(recordVisitFn).toHaveBeenCalledTimes(1);
  expect(unsaveStoreFn).not.toHaveBeenCalled();
  expect(noticeText()).toBe("記録を更新できませんでした再読み込み");
  expect(button("保存する")).toBeTruthy();
  expect(screen.queryByText("1回チェックイン")).toBeNull();
});

it("does not take the second click of a double click as another visit", async () => {
  vi.mocked(recordVisitFn).mockResolvedValue({ kind: "Conflict" });
  await show(SAVED);
  await act(async () => {
    button("チェックイン").dispatchEvent(
      new MouseEvent("click", { bubbles: true, detail: 2 }),
    );
  });
  expect(recordVisitFn).not.toHaveBeenCalled();
});

it("still tells what became of the record when the store is gone with its page", async () => {
  function Page({ store }: { store: Promise<boolean> }) {
    return use(store) ? (
      <StoreRecords storeId="s" name="喫茶 水音" record={null}>
        <RecordActions name="喫茶 水音" />
      </StoreRecords>
    ) : (
      <p>No places found</p>
    );
  }
  let gone = () => {};
  function Site() {
    const [store, setStore] = useState(() => Promise.resolve(true));
    gone = () => setStore(Promise.resolve(false));
    return (
      <Suspense>
        <Page store={store} />
      </Suspense>
    );
  }
  let answer = (_: unknown) => {};
  vi.mocked(recordVisitFn).mockReturnValue(
    new Promise((resolve) => {
      answer = resolve;
    }) as never,
  );
  const router = await renderInRouter(<Site />);
  await tap("チェックイン");
  await act(async () => gone());
  expect(screen.getByText("No places found")).toBeTruthy();
  await act(async () => answer({ kind: "NotSavable" }));
  expect(noticeText()).toBe("記録を更新できませんでした再読み込み");

  await act(() => router.navigate({ to: "/saves" as never }));
  expect(noticeText()).toBe("");
});

it("leads to the visits", async () => {
  vi.mocked(recordVisitFn).mockResolvedValue({
    kind: "Visited",
    newlySaved: true,
    visitCount: 1,
  } as never);
  const router = await show(null);
  await tap("チェックイン");
  await tap("履歴を見る");
  expect(router.state.location.pathname).toBe("/visits");
});
