import { act, cleanup, screen } from "@testing-library/react";
import { createRef, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderInRouter } from "@/components/bookmark/__tests__/renderInRouter";
import { recordVisitFn, unsaveStoreFn } from "@/components/bookmark/action";
import type { NumberedSave } from "../display";
import { SavedStores } from "../SavedStores";
import { mySave } from "./saves";

vi.mock("@/components/bookmark/action", () => ({
  unsaveStoreFn: vi.fn(),
  recordVisitFn: vi.fn(),
  setMemoFn: vi.fn(),
}));

const onClearFilter = vi.fn();
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const show = (saves: readonly NumberedSave[], filtered = false) =>
  renderInRouter(
    <SavedStores
      saves={saves}
      locations={[]}
      view="list"
      filtered={filtered}
      heading={createRef()}
      onClearFilter={onClearFilter}
      onMapFail={() => {}}
    />,
  );
const button = (name: string) => screen.getByRole("button", { name });
const tap = (name: string) => act(async () => button(name).click());
const notices = () =>
  screen
    .getAllByRole("status")
    .map(({ textContent }) => textContent)
    .join("");

it.each([
  [
    { kind: "Visited", newlySaved: false, visitCount: 2 },
    "2回目のチェックインです履歴を見る",
  ],
  [
    { kind: "Visited", newlySaved: true, visitCount: 1 },
    "保存してチェックインしました履歴を見る",
  ],
  [{ kind: "NotSavable" }, "別の端末で保存が外されました再読み込み"],
  [{ kind: "NotFound" }, "別の端末で保存が外されました再読み込み"],
  [{ kind: "Conflict" }, "チェックインできませんでした再試行"],
])("records a visit: %o", async (result, message) => {
  vi.mocked(recordVisitFn).mockResolvedValue(result as never);
  await show([mySave("水音")]);
  await tap("水音にチェックイン");
  expect(notices()).toBe(message);
});

it("tries a visit again", async () => {
  vi.mocked(recordVisitFn)
    .mockRejectedValueOnce(new Error("down"))
    .mockResolvedValueOnce({
      kind: "Visited",
      newlySaved: false,
      visitCount: 1,
    } as never);
  await show([mySave("水音"), mySave("活字")]);
  await tap("活字にチェックイン");
  await tap("再試行");
  const call = [{ data: { storeId: "活字" } }];
  expect(vi.mocked(recordVisitFn).mock.calls).toEqual([call, call]);
  expect(notices()).toBe("1回目のチェックインです履歴を見る");
});

it.each([
  [{ kind: "Unsaved" }, "保存を解除しました閉じる"],
  [{ kind: "NotSaved" }, "別の端末で保存が外されました再読み込み"],
  [{ kind: "Conflict" }, "記録を更新できませんでした再読み込み"],
])("takes a save away: %o", async (result, message) => {
  vi.mocked(unsaveStoreFn).mockResolvedValue(result as never);
  await show([mySave("水音"), mySave("活字", {}, { memo: "カード" })]);
  await tap("水音の保存を解除");
  expect(notices()).toBe(message);
  await tap("活字の保存を解除");
  expect(unsaveStoreFn).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("alertdialog").textContent).toContain(
    "「活字」のメモも削除されます。",
  );
});

it("shows a store without a page as the record of the user", async () => {
  await show([
    mySave("つぐみ", { status: "withdrawn" }, { visitCount: 2, memo: "菓子" }),
    mySave("atelier", {
      name: null,
      status: "rejected",
      address: null,
      link: "https://atelier.example.jp/",
    }),
    mySave("新しい店", { status: "awaiting" }),
    mySave("こだま", { status: "closed" }),
  ]);
  const [withdrawn, nameless, awaiting, closed] =
    screen.getAllByRole("listitem");
  expect(withdrawn?.textContent).toContain("カフェ・スイーツ · 掲載をやめた");
  expect(withdrawn?.textContent).toContain("instagram.com/つぐみ");
  expect(withdrawn?.textContent).toContain("2回チェックイン");
  expect(withdrawn?.textContent).toContain("京都府京都市中京区木屋町三条1");
  expect(withdrawn?.textContent).toContain("菓子編集");
  expect(nameless?.querySelector("h2")?.textContent).toBe("atelier.example.jp");
  expect(nameless?.textContent).toContain("登録しない");
  expect(nameless?.textContent).toContain("https://atelier.example.jp/");
  expect(awaiting?.textContent).toContain("登録待ち");
  expect(closed?.textContent).toContain("閉店 · カフェ・スイーツ · 木屋町三条");

  const pages = screen
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"))
    .filter((href) => href?.startsWith("/"));
  expect(pages).toEqual([`/stores/${encodeURIComponent("こだま")}`]);
  expect(
    screen.getByText("公開が終わったお店も、記録は手元に残ります。"),
  ).toBeTruthy();
});

it("does not say that a store ended while none did", async () => {
  await show([mySave("水音"), mySave("新しい店", { status: "awaiting" })]);
  expect(screen.queryByText(/公開が終わった/)).toBeNull();
});

it("says that nothing is saved, or nothing of the chosen categories", async () => {
  await show([]);
  expect(notices()).toContain("No saved places yet");
  expect(
    screen.getByRole("link", { name: "周辺のお店を見る" }).getAttribute("href"),
  ).toBe("/");
  cleanup();
  await show([], true);
  expect(notices()).toContain("No matching places");
  await tap("絞り込みを外す");
  expect(onClearFilter).toHaveBeenCalledTimes(1);
});

it("leads to the linked store once, and again from another link", async () => {
  const scrolled = vi.fn();
  Element.prototype.scrollIntoView = function scroll() {
    scrolled(this.id);
  };
  const store = mySave("水音");
  let load = (_: readonly NumberedSave[]) => {};
  function Screen() {
    const [saves, setSaves] = useState<readonly NumberedSave[]>([]);
    load = setSaves;
    return (
      <SavedStores
        saves={saves}
        locations={[]}
        view="list"
        filtered={false}
        heading={createRef()}
        onClearFilter={onClearFilter}
        onMapFail={() => {}}
      />
    );
  }
  const router = await renderInRouter(<Screen />);
  const follow = () =>
    act(() => router.navigate({ to: "/", hash: store.storeId } as never));
  await follow();
  expect(scrolled).not.toHaveBeenCalled();
  await act(async () => load([store]));
  expect(scrolled).toHaveBeenCalledWith(store.storeId);

  // Such as after a check-in: the person may have scrolled away.
  scrolled.mockClear();
  await act(async () => load([{ ...store, visitCount: 1 }]));
  expect(scrolled).not.toHaveBeenCalled();

  await follow();
  expect(scrolled).toHaveBeenCalledWith(store.storeId);
});
