import type { MyVisit } from "@repo/core/application/bookmark/listMyVisits";
import { act, cleanup, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderInRouter } from "@/components/bookmark/__tests__/renderInRouter";
import { deleteVisitFn } from "@/components/bookmark/action";
import { VisitList } from "../VisitList";

vi.mock("@/components/bookmark/action", () => ({ deleteVisitFn: vi.fn() }));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const visit = (
  visitId: string,
  visitedAt: string,
  store: Partial<MyVisit["store"]> = {},
) =>
  ({
    visitId,
    visitedAt: new Date(visitedAt),
    store: {
      id: "s",
      name: "喫茶 水音",
      category: "cafe",
      link: "https://mizune.example",
      iconUrl: null,
      photoUrl: null,
      isPublic: true,
      ...store,
    },
  }) as MyVisit;

const show = (visits: readonly MyVisit[]) =>
  renderInRouter(
    <VisitList
      visits={visits}
      now={new Date("2026-12-29T00:00:00.000Z")}
      heading={createRef()}
    />,
  );
const tap = (name: string) =>
  act(async () => screen.getByRole("button", { name }).click());

const DECEMBER = visit("a", "2026-12-12T05:20:00.000Z");
const DELETE = "喫茶 水音の12月12日（土） 14:20のチェックインを削除";

it("groups the visits by month and counts them", async () => {
  await show([
    DECEMBER,
    visit("b", "2026-12-02T06:30:00.000Z", { name: null, isPublic: false }),
    visit("c", "2025-12-15T04:10:00.000Z"),
  ]);
  const months = screen
    .getAllByRole("region")
    .map((region) => region.textContent);
  expect(months).toHaveLength(2);
  expect(months[0]).toMatch(
    /^December2回チェックイン喫茶 水音.*mizune\.example/,
  );
  expect(months[1]).toMatch(/^December 20251回チェックイン/);
  // A store without a page is no link.
  expect(screen.getAllByRole("link")).toHaveLength(2);
});

it.each([
  [{ kind: "Deleted" }, ""],
  [{ kind: "VisitNotFound" }, "この記録はすでに削除されています再読み込み"],
  [{ kind: "NotSaved" }, "この記録はすでに削除されています再読み込み"],
  [{ kind: "Conflict" }, "記録を更新できませんでした再読み込み"],
])("deletes a visit after a question: %o", async (result, message) => {
  vi.mocked(deleteVisitFn).mockResolvedValue(result as never);
  await show([DECEMBER, visit("b", "2026-12-02T06:30:00.000Z")]);
  await tap(DELETE);
  expect(screen.getByRole("alertdialog").textContent).toContain(
    "「喫茶 水音」の12月12日 14:20の記録を削除します。お店の保存とメモは残ります。",
  );
  await tap("キャンセル");
  expect(deleteVisitFn).not.toHaveBeenCalled();

  await tap(DELETE);
  await tap("削除する");
  expect(vi.mocked(deleteVisitFn).mock.calls).toEqual([
    [{ data: { storeId: "s", visitId: "a" } }],
  ]);
  expect(screen.getByRole("status").textContent).toBe(message);
});

it("shows the visit again when it could not be deleted", async () => {
  vi.mocked(deleteVisitFn).mockRejectedValue(new Error("down"));
  await show([DECEMBER]);
  await tap(DELETE);
  await tap("削除する");
  expect(screen.getByRole("button", { name: DELETE })).toBeTruthy();
});
