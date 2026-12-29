import type { StoreId } from "@repo/core/domain/shared/id";
import {
  type AnyRoute,
  createMemoryHistory,
  createRootRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NoticeBoard } from "@/components/bookmark/NoticeBoard";
import { useKeptFocus } from "@/components/ui/useKeptFocus";
import { Route as ListingsRoute } from "@/routes/admin/index";
import { Route as ListingRoute } from "@/routes/admin/stores.$storeId";
import { loadListingFn, loadListingsFn, manageStoreFn } from "../action";
import { listing } from "./stores";

// The pages of the admins, with the router and what they do with the URL.

vi.mock("../action", () => ({
  loadListingsFn: vi.fn(),
  loadListingFn: vi.fn(),
  manageStoreFn: vi.fn(),
  closeReportFn: vi.fn(),
  addStoreFn: vi.fn(),
}));

beforeEach(() => {
  const none = { items: [], hasMore: false };
  vi.mocked(loadListingsFn).mockImplementation((async ({
    data: { query },
  }: {
    data: { query: string | null };
  }) =>
    query === null
      ? { kind: "Queue", stores: none, reports: none }
      : {
          kind: "Search",
          query,
          stores: query === "zz" ? [] : [listing({ id: "t" as StoreId })],
        }) as never);
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

async function open(url: string) {
  const root = createRootRoute({
    component: function App() {
      useKeptFocus();
      return (
        <NoticeBoard>
          <Outlet />
        </NoticeBoard>
      );
    },
  });
  const getParentRoute = () => root;
  // As in `routeTree.gen.ts`.
  const pages = [
    ListingsRoute.update({
      id: "/admin/",
      path: "/admin/",
      getParentRoute,
    } as never) as unknown,
    ListingRoute.update({
      id: "/admin/stores/$storeId",
      path: "/admin/stores/$storeId",
      getParentRoute,
    } as never) as unknown,
  ];
  const router = createRouter({
    routeTree: root.addChildren(pages as never) as unknown as AnyRoute,
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  await router.load();
  await act(async () => {
    // The type of the router is that of the app.
    render(<RouterProvider router={router as never} />);
  });
  return router;
}
const press = async (name: string) => {
  const button = await screen.findByRole("button", { name });
  await act(async () => {
    button.focus();
    button.click();
  });
};

it("tells what a store lacks as soon as it can't be registered", async () => {
  vi.mocked(loadListingFn).mockResolvedValue({
    kind: "Found",
    store: listing({
      state: "awaitingConfirmation",
      name: null,
      address: null,
      category: "other",
    }),
    reports: [],
  } as never);
  vi.mocked(manageStoreFn).mockResolvedValue({ kind: "MissingFacts" } as never);
  const router = await open("/admin/stores/s");
  await press("登録する");
  await screen.findByRole("heading", { level: 1, name: "Add a place" });
  expect(router.state.location.search).toEqual({ task: "register" });
  expect(
    screen.getAllByRole("alert").map(({ textContent }) => textContent),
  ).toEqual([
    "店名を入力してください。",
    "住所が見つかりません。番地まで入力してください。",
    "登録にはカテゴリーが必要です。",
  ]);
});

it.each([
  ["/admin?q=zz", "Listings"],
  ["/admin?q=水音", "Listings"],
  ["/admin/stores/s?task=merge&q=zz", "Merge places"],
])("keeps the focus when the search is closed: %s", async (url, title) => {
  vi.mocked(loadListingFn).mockResolvedValue({
    kind: "Found",
    store: listing(),
    reports: [],
  } as never);
  const router = await open(url);
  await press("検索を閉じる");
  await vi.waitFor(() =>
    expect(screen.queryByRole("button", { name: "検索を閉じる" })).toBeNull(),
  );
  expect(router.state.location.search).not.toHaveProperty("q");
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { level: 1, name: title }),
  );
});
