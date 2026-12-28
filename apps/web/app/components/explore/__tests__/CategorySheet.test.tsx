import type { FindStoresNearbyResult } from "@repo/core/application/store/findStoresNearby";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CategorySheet } from "../CategorySheet";

const result = (count: number, hasMore = false) =>
  ({ stores: Array(count).fill({}), hasMore }) as FindStoresNearbyResult;

const onApply = vi.fn();
afterEach(() => {
  cleanup();
  onApply.mockClear();
});

type Preview = (
  categories: string | undefined,
) => Promise<FindStoresNearbyResult>;

const open = (preview: Preview | null) =>
  act(async () => {
    render(
      <CategorySheet
        open
        chosen={["bar"]}
        preview={preview}
        onApply={onApply}
        onClose={() => {}}
      />,
    );
  });
const submit = () => screen.getByRole("button", { name: /表示/ });
const toggle = (name: string) =>
  act(async () => screen.getByRole("checkbox", { name }).click());

it("tells how many stores the choice shows, and applies it", async () => {
  const counts: Record<string, number> = { bar: 1, "bar,shopping": 3 };
  await open(async (categories) => result(counts[categories ?? ""] ?? 5));
  expect(screen.getAllByRole("checkbox")).toHaveLength(8);
  expect(submit().textContent).toBe("1件を表示");
  await toggle("買い物");
  expect(submit().textContent).toBe("3件を表示");
  expect(onApply).not.toHaveBeenCalled();
  await act(async () => submit().click());
  expect(onApply.mock.calls).toEqual([[["bar", "shopping"]]]);
});

it("takes a category back, and all of them at once", async () => {
  await open(async (categories) => result(categories ? 1 : 5));
  await toggle("買い物");
  await toggle("お酒");
  await act(async () => submit().click());
  await act(async () =>
    screen.getByRole("button", { name: "すべて解除" }).click(),
  );
  expect(submit().textContent).toBe("5件を表示");
  await act(async () => submit().click());
  expect(onApply.mock.calls).toEqual([[["shopping"]], [[]]]);
});

it("says that there are more than are counted", async () => {
  await open(async () => result(300, true));
  expect(submit().textContent).toBe("300件以上を表示");
});

it.each<[string, Preview | null]>([
  ["there is no range", null],
  ["the count fails", () => Promise.reject(new Error("down"))],
])("can be applied without a count when %s", async (_, preview) => {
  await open(preview);
  expect(submit().textContent).toBe("表示する");
  await act(async () => submit().click());
  expect(onApply).toHaveBeenCalledTimes(1);
});

it("does not show the count of an earlier choice", async () => {
  let answer = (_: FindStoresNearbyResult) => {};
  await open((categories) =>
    categories === "bar"
      ? new Promise((resolve) => {
          answer = resolve;
        })
      : Promise.resolve(result(3)),
  );
  expect(submit().textContent).toBe("表示する");
  await toggle("買い物");
  await act(async () => answer(result(1)));
  expect(submit().textContent).toBe("3件を表示");
  await toggle("買い物");
  expect(submit().textContent).toBe("表示する");
});
