import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderInRouter } from "@/components/bookmark/__tests__/renderInRouter";
import { saveStoreFn } from "@/components/bookmark/action";
import { Explore } from "../Explore";
import type { NearbyStores } from "../nearbySaves";

vi.mock("@/components/bookmark/action", () => ({ saveStoreFn: vi.fn() }));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const store = (id: string) => ({
  id,
  name: id,
  category: "cafe",
  address: "京都府京都市中京区木屋町三条1",
  location: { lat: 35, lng: 135 },
  iconUrl: null,
  photoUrl: null,
  distanceMeters: 100,
});
const show = async () => {
  const result = Promise.resolve({
    stores: [store("水音"), store("活字")],
    hasMore: false,
    savedIds: ["活字"],
  } as unknown as NearbyStores);
  return renderInRouter(
    <Explore
      search={{ range: "35,135,34.9,134.9,35.1,135.1", view: "list" }}
      result={result}
      onRetry={() => {}}
      onChange={() => {}}
      findStores={() => result}
      findDestinations={() => new Promise(() => {})}
    />,
  );
};
const tap = (name: string) =>
  act(async () => screen.getByRole("button", { name }).click());

it.each([
  [{ kind: "Saved" }, ""],
  [{ kind: "AlreadySaved" }, "すでに保存済みです保存を見る"],
  [{ kind: "NotSavable" }, "このお店は保存できません再読み込み"],
  [{ kind: "NotFound" }, "このお店は保存できません再読み込み"],
  [{ kind: "Conflict" }, "保存に失敗しました閉じる"],
  [{ kind: "TooManyGuests" }, "保存に失敗しました閉じる"],
])("saves a store of the range: %o", async (result, message) => {
  vi.mocked(saveStoreFn).mockResolvedValue(result as never);
  await show();
  await tap("水音を保存する");
  expect(vi.mocked(saveStoreFn).mock.calls).toEqual([
    [{ data: { storeId: "水音" } }],
  ]);
  expect(screen.getByRole("status").textContent).toBe(message);
});

it("takes the mark back when the save does not arrive", async () => {
  let fail = (_: Error) => {};
  vi.mocked(saveStoreFn).mockReturnValue(
    new Promise((_, reject) => {
      fail = reject;
    }) as never,
  );
  await show();
  await tap("水音を保存する");
  await tap("水音は保存済み");
  expect(screen.getByRole("status").textContent).toBe("");
  expect(saveStoreFn).toHaveBeenCalledTimes(1);
  await act(async () => fail(new Error("down")));
  expect(screen.getByRole("button", { name: "水音を保存する" })).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe(
    "保存に失敗しました閉じる",
  );
  await tap("閉じる");
  expect(screen.getByRole("status").textContent).toBe("");
});

it("says that a store is saved already, without another save", async () => {
  await show();
  await tap("活字は保存済み");
  expect(saveStoreFn).not.toHaveBeenCalled();
  expect(screen.getByRole("status").textContent).toBe(
    "すでに保存済みです保存を見る",
  );
});
