import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderInRouter } from "@/components/bookmark/__tests__/renderInRouter";
import { MergeStore } from "../MergeStore";
import { listing } from "./stores";

const onQuery = vi.fn();
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

const field = () =>
  screen.getByRole<HTMLInputElement>("textbox", { name: "店名・リンクで検索" });
const show = (query: string) =>
  renderInRouter(
    <MergeStore
      store={listing()}
      query={query}
      found={query === "" ? null : { query, stores: [] }}
      onQuery={onQuery}
      field={null}
      busy={false}
      onChoose={() => {}}
    />,
  );
const pause = (ms = 300) => act(() => vi.advanceTimersByTimeAsync(ms));

it("asks once for what was typed, after a pause", async () => {
  await show("");
  fireEvent.change(field(), { target: { value: "な" } });
  await pause(100);
  fireEvent.change(field(), { target: { value: " なぎ " } });
  await pause(100);
  expect(onQuery).not.toHaveBeenCalled();
  await pause();
  expect(onQuery.mock.calls).toEqual([["なぎ"]]);
});

it("does not ask again for the words of a search that is closed", async () => {
  await show("なぎ");
  fireEvent.click(screen.getByRole("button", { name: "検索を閉じる" }));
  expect(field().value).toBe("");
  await pause();
  expect(new Set(onQuery.mock.calls.flat())).toEqual(new Set([""]));
});
