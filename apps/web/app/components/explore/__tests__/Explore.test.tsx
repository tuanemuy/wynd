import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  noticeText,
  renderInRouter,
} from "@/components/bookmark/__tests__/renderInRouter";
import { saveStoreFn } from "@/components/bookmark/action";
import { Explore } from "../Explore";
import type { NearbyStores } from "../nearbySaves";
import { formatRange, rangeAround } from "../range";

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
  expect(noticeText()).toBe(message);
});

it.each([
  ["NotSavable", 0],
  ["NotFound", 0],
  ["Conflict", 1],
  ["Saved", 1],
])("after %s, the stores load again %d times by themselves", async (kind, times) => {
  vi.mocked(saveStoreFn).mockResolvedValue({ kind } as never);
  const router = await show();
  const reload = vi.spyOn(router, "invalidate");
  await tap("水音を保存する");
  expect(reload).toHaveBeenCalledTimes(times);
  if (times === 0) {
    await tap("再読み込み");
    expect(reload).toHaveBeenCalledTimes(1);
  }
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
  expect(noticeText()).toBe("");
  expect(saveStoreFn).toHaveBeenCalledTimes(1);
  await act(async () => fail(new Error("down")));
  expect(screen.getByRole("button", { name: "水音を保存する" })).toBeTruthy();
  expect(noticeText()).toBe("保存に失敗しました閉じる");
  await tap("閉じる");
  expect(noticeText()).toBe("");
});

it("says that a store is saved already, without another save", async () => {
  await show();
  await tap("活字は保存済み");
  expect(saveStoreFn).not.toHaveBeenCalled();
  expect(noticeText()).toBe("すでに保存済みです保存を見る");
});

const HERE = { lat: 35, lng: 135 };
const THERE = { lat: 36, lng: 139 };
const choose = async (categories: string | undefined, name: string) => {
  const onChange = vi.fn();
  const findDestinations = vi.fn(async () => ({
    locations: {
      kind: "Found" as const,
      candidates: [
        ["municipality", "高崎市", 8209] as const,
        ["station", "高崎駅", 1000] as const,
      ].map(([kind, label, radiusMeters]) => ({
        kind,
        label,
        radiusMeters,
        area: "群馬県",
        location: THERE,
      })),
    },
    stores: [
      { ...store("六角レコード"), category: "shopping", location: THERE },
    ],
  }));
  const result = Promise.resolve({
    stores: [],
    hasMore: false,
    savedIds: [],
  } as unknown as NearbyStores);
  await renderInRouter(
    <Explore
      search={{
        range: formatRange(rangeAround(HERE)),
        view: "list",
        ...(categories ? { categories } : {}),
      }}
      result={result}
      onRetry={() => {}}
      onChange={onChange}
      findStores={() => result}
      findDestinations={findDestinations as never}
    />,
  );
  await act(async () => screen.getByRole("button", { name: /で検索/ }).click());
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "高崎" } });
  const button = await screen.findByRole("button", { name: new RegExp(name) });
  await act(async () => button.click());
  expect(findDestinations.mock.calls).toEqual([
    [{ query: "高崎", near: HERE }],
  ]);
  return onChange.mock.calls;
};

it("goes to a range that shows a municipality, and 1 km around a station", async () => {
  expect(await choose(undefined, "高崎市")).toEqual([
    [{ range: formatRange(rangeAround(THERE, 8209)), place: "高崎市" }],
  ]);
  cleanup();
  expect(await choose(undefined, "高崎駅")).toEqual([
    [{ range: formatRange(rangeAround(THERE, 1000)), place: "高崎駅" }],
  ]);
});

it.each([
  ["cafe,food", "六角レコード", true],
  ["cafe,shopping", "六角レコード", false],
  ["cafe", "高崎駅", false],
  [undefined, "六角レコード", false],
])("with the categories %s, %s takes them away: %s", async (categories, name, takes) => {
  const [[change]] = (await choose(categories, name)) as [[object]];
  expect("categories" in change).toBe(takes);
});
