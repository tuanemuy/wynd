import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render } from "@testing-library/react";
import type { ReactNode } from "react";

/** Renders inside a router that has the pages the records lead to. */
export async function renderInRouter(content: ReactNode) {
  const root = createRootRoute({ component: () => content });
  const pages = ["/", "/saves", "/visits", "/stores/$storeId"].map((path) =>
    createRoute({ getParentRoute: () => root, path }),
  );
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
