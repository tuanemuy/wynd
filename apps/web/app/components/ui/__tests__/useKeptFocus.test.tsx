import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act, cleanup, render } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { afterEach, expect, it } from "vitest";
import { useKeptFocus } from "../useKeptFocus";

afterEach(cleanup);

let show = (_: ReactNode) => {};
function Screen() {
  const [content, setContent] = useState<ReactNode>(null);
  show = setContent;
  return content;
}

/** Shows `first`, and returns what shows another content. */
async function start(first: ReactNode) {
  const root = createRootRoute({
    component: function App() {
      useKeptFocus();
      return <Outlet />;
    },
  });
  const router = createRouter({
    routeTree: root.addChildren(
      ["/", "/other"].map((path) =>
        createRoute({ getParentRoute: () => root, path, component: Screen }),
      ),
    ),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  await act(async () => {
    // The type of the router is that of the app.
    render(<RouterProvider router={router as never} />);
  });
  await turnTo(first);
  return router;
}
const turnTo = (content: ReactNode) => act(async () => show(content));
const element = (selector: string) =>
  document.querySelector<HTMLElement>(selector);
/** The page itself holds the text of all titles. */
const focused = () => {
  const { activeElement, body } = document;
  return activeElement === body ? null : activeElement?.textContent;
};

const BUTTON = <button type="button">go</button>;

it("goes to the title when the control that has it is gone", async () => {
  await start([
    <main key="m">
      <h1>Title</h1>
      {BUTTON}
    </main>,
  ]);
  element("button")?.focus();
  await turnTo([
    <main key="m">
      <h1>Title</h1>
    </main>,
  ]);
  expect(focused()).toBe("Title");
});

it("waits for the title of a screen that loads", async () => {
  await start(<main>{BUTTON}</main>);
  element("button")?.focus();
  await turnTo(<p>loading</p>);
  expect(document.activeElement).toBe(document.body);
  await turnTo(
    <main>
      <h1>Title</h1>
    </main>,
  );
  expect(focused()).toBe("Title");
});

it("stays in the dialog that is open", async () => {
  const dialog = (content: ReactNode) => [
    <main key="m">
      <h1>Title</h1>
    </main>,
    <dialog key="d" open>
      <h2>Sheet</h2>
      {content}
    </dialog>,
  ];
  await start(dialog(BUTTON));
  element("button")?.focus();
  await turnTo(dialog(null));
  expect(focused()).toBe("Sheet");
});

it("leaves it where it is, and where the person let it go", async () => {
  const main = (content: ReactNode, more = "") => (
    <main>
      <h1>Title</h1>
      <input />
      {content}
      {more && <p>{more}</p>}
    </main>
  );
  await start(main(BUTTON));
  element("input")?.focus();
  await turnTo(main(null));
  expect(document.activeElement).toBe(element("input"));

  await turnTo(main(BUTTON));
  element("button")?.focus();
  element("button")?.blur();
  await turnTo(main(BUTTON, "more"));
  expect(document.activeElement).toBe(document.body);
  element("h1")?.click();
  await turnTo(main(null));
  expect(document.activeElement).toBe(document.body);
});

it("does not go to the title of another page", async () => {
  const router = await start(<main>{BUTTON}</main>);
  element("button")?.focus();
  await act(() => router.navigate({ to: "/other" } as never));
  await turnTo(
    <main>
      <h1>Other</h1>
    </main>,
  );
  expect(document.activeElement).toBe(document.body);
});
