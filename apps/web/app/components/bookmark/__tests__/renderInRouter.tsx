import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { useKeptFocus } from "@/components/ui/useKeptFocus";
import { NoticeBoard } from "../NoticeBoard";

/** Renders inside a router that has the pages the records lead to. */
export async function renderInRouter(content: ReactNode) {
  const root = createRootRoute({
    component: function App() {
      useKeptFocus();
      return <NoticeBoard>{content}</NoticeBoard>;
    },
  });
  const pages = [
    "/",
    "/saves",
    "/visits",
    "/account",
    "/privacy",
    "/owner",
    "/stores/$storeId",
    "/admin",
    "/admin/stores/$storeId",
  ].map((path) => createRoute({ getParentRoute: () => root, path }));
  const router = createRouter({
    routeTree: root.addChildren(pages),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  await act(async () => {
    // The type of the router is that of the app.
    render(<RouterProvider router={router as never} />);
  });
  return router;
}

/** What the screen and the notice board tell. */
export const noticeText = () =>
  screen
    .getAllByRole("status")
    .map(({ textContent }) => textContent)
    .join("");
