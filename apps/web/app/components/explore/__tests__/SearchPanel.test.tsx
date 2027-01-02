import type { SearchDestinationsResult } from "@repo/core/application/store/searchDestinations";
import { StoreId } from "@repo/core/domain/shared/id";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SearchPanel } from "../SearchPanel";

const NOTHING: SearchDestinationsResult = {
  locations: { kind: "Found", candidates: [] },
  stores: [],
};
const STATION = {
  label: "六角駅",
  kind: "station",
  area: "京都府京都市中京区",
  location: { lat: 35, lng: 135 },
  radiusMeters: 1000,
} as const;
const STORE = {
  id: StoreId.create("records"),
  name: "六角レコード",
  category: "shopping",
  address: "京都府京都市中京区六角通3-4",
  location: { lat: 35.1, lng: 135.1 },
} as const;
const BOTH: SearchDestinationsResult = {
  locations: { kind: "Found", candidates: [STATION] },
  stores: [STORE],
};

type Pending = {
  query: string;
  resolve: (result: SearchDestinationsResult) => void;
  reject: () => void;
};
let searches: Pending[];
const onChoose = vi.fn();
const onClose = vi.fn();

const search = (query: string) =>
  new Promise<SearchDestinationsResult>((resolve, reject) => {
    searches.push({ query, resolve, reject: () => reject(new Error("down")) });
  });

beforeEach(() => {
  vi.useFakeTimers();
  searches = [];
  onChoose.mockClear();
  onClose.mockClear();
  render(
    <SearchPanel open search={search} onChoose={onChoose} onClose={onClose} />,
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const field = () => screen.getByRole<HTMLInputElement>("textbox");
const type = (text: string) =>
  fireEvent.change(field(), { target: { value: text } });
const pause = () => act(() => vi.advanceTimersByTimeAsync(250));
const settle = async (n: number, result: SearchDestinationsResult | null) => {
  const pending = searches[n];
  if (!pending) throw new Error(`No search ${n}`);
  await act(async () => {
    if (result) pending.resolve(result);
    else pending.reject();
  });
};
const queries = () => searches.map(({ query }) => query);
const tap = (name: string | RegExp) =>
  act(() => screen.getByRole("button", { name }).click());

it("searches once after a pause in the typing, without the spaces around", async () => {
  type("六");
  type(" 六角 ");
  await pause();
  expect(queries()).toEqual(["六角"]);
  type("六角");
  await pause();
  expect(queries()).toEqual(["六角"]);
});

it("does not search for nothing", async () => {
  type("  ");
  await pause();
  expect(queries()).toEqual([]);
});

it("shows both kinds of candidates, and gives the chosen one", async () => {
  type("六角");
  await pause();
  await settle(0, BOTH);
  expect(
    screen.getAllByRole("heading").map(({ textContent }) => textContent),
  ).toEqual(["Areas & stations", "Shops"]);
  expect(screen.getByRole("button", { name: /六角レコード/ }).textContent).toBe(
    "六角レコード買い物 · 京都市中京区 六角通",
  );
  tap(/六角駅/);
  tap(/六角レコード/);
  expect(onChoose.mock.calls).toEqual([
    [{ name: "六角駅", location: STATION.location, radiusMeters: 1000 }],
    [
      {
        name: "六角レコード",
        location: STORE.location,
        store: { id: STORE.id, category: "shopping" },
      },
    ],
  ]);
});

it.each([
  ["station", "東京都府中市", "駅 · 東京都府中市"],
  ["area", "東京都府中市", "地名 · 東京都府中市"],
  ["municipality", "東京都", "地名 · 東京都"],
  ["prefecture", "", "地名"],
] as const)("tells where a %s in %j is", async (kind, area, caption) => {
  type("六角");
  await pause();
  const location = { ...STATION, label: "府中", kind, area };
  await settle(0, {
    locations: { kind: "Found", candidates: [location] },
    stores: [],
  });
  expect(screen.getByRole("button", { name: /府中/ }).textContent).toBe(
    `府中${caption}`,
  );
});

it("keeps the text when nothing is found, and clears it on request", async () => {
  type("六角坂");
  await pause();
  await settle(0, NOTHING);
  expect(screen.getByRole("heading").textContent).toBe("No results");
  expect(field().value).toBe("六角坂");
  act(() => screen.getAllByRole("button", { name: "入力を消す" })[1]?.click());
  expect(field().value).toBe("");
  expect(screen.queryByRole("heading")).toBeNull();
});

it("shows the stores alone when locations can't be searched", async () => {
  type("六角");
  await pause();
  await settle(0, {
    locations: { kind: "LocationsUnavailable" },
    stores: [STORE],
  });
  expect(screen.getByText(/地名・駅名を検索できません/)).toBeTruthy();
  expect(screen.getByRole("heading").textContent).toBe("Shops");
});

it("shows only the answer to the last text", async () => {
  type("六");
  await pause();
  type("六角");
  await pause();
  await settle(1, BOTH);
  await settle(0, NOTHING);
  expect(screen.queryByText("No results")).toBeNull();
  expect(screen.getByRole("button", { name: /六角駅/ })).toBeTruthy();
});

it("says that the search failed, and tries the same text again", async () => {
  type("六角");
  await pause();
  await settle(0, null);
  expect(screen.getByRole("alert")).toBeTruthy();
  tap("再読み込み");
  expect(screen.queryByRole("alert")).toBeNull();
  await pause();
  expect(queries()).toEqual(["六角", "六角"]);
  await settle(1, BOTH);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByRole("button", { name: /六角駅/ })).toBeTruthy();
});

it("closes without a choice", () => {
  tap("キャンセル");
  expect(onClose).toHaveBeenCalled();
  expect(onChoose).not.toHaveBeenCalled();
});
