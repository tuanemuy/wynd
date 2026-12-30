import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/__root";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("loads a page that failed again from the failure of the root", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  let down = true;
  const { errorComponent } = Route.options;
  // Without the document that the root draws around the page.
  const root = createRootRoute({
    component: Outlet,
    ...(errorComponent && { errorComponent }),
  });
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    loader: () => {
      if (down) throw new Error("the secret of the server");
      return "読み込んだページ";
    },
    component: () => <p>{page.useLoaderData()}</p>,
  });
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  // The type of the router is that of the app.
  render(<RouterProvider router={router as never} />);

  expect(await screen.findByText("表示できませんでした")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).not.toContain("secret");
  expect(screen.getByText("トップへ戻る").getAttribute("href")).toBe("/");

  down = false;
  fireEvent.click(screen.getByRole("button", { name: "再読み込み" }));
  expect(await screen.findByText("読み込んだページ")).toBeTruthy();
  expect(screen.queryByText("表示できませんでした")).toBeNull();
});
