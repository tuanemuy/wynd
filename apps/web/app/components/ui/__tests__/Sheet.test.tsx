import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { Sheet } from "../Sheet";

// These tests are about when React runs, so nothing may wait for it.
beforeAll(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", false);
});
afterAll(() => {
  vi.unstubAllGlobals();
});
afterEach(cleanup);

function Host({ closed = () => {} }: { closed?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        開く
      </button>
      <Sheet
        open={open}
        title="シート"
        onClose={() => {
          closed();
          setOpen(false);
        }}
      >
        <p>中身</p>
        <button
          type="button"
          onClick={() => Promise.resolve().then(() => setOpen(false))}
        >
          送って閉じる
        </button>
      </Sheet>
    </>
  );
}
const press = (name: string) => screen.getByText(name).click();
const content = () => screen.queryByText("中身");
const dialog = () => {
  const found = document.querySelector("dialog");
  if (!found) throw new Error("no dialog");
  return found;
};

it("opens again when it is asked to the moment its content is gone", async () => {
  render(<Host />);
  press("開く");
  await waitFor(() => expect(content()).not.toBeNull());

  const reopened = new Promise<void>((resolve) => {
    new MutationObserver((_, observer) => {
      if (content()) return;
      observer.disconnect();
      press("開く");
      resolve();
    }).observe(document.body, { childList: true, subtree: true });
  });
  press("送って閉じる");
  await reopened;
  // The `close` event of the first time has come by now.
  await new Promise((resolve) => setTimeout(resolve, 50));

  expect(content()).not.toBeNull();
  expect(dialog().open).toBe(true);
});

it("ignores the close event of an earlier time while it is open", async () => {
  render(<Host />);
  press("開く");
  await waitFor(() => expect(dialog().open).toBe(true));
  dialog().dispatchEvent(new Event("close"));
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(content()).not.toBeNull();
});

it("tells of a close by the browser", async () => {
  render(<Host />);
  press("開く");
  await waitFor(() => expect(dialog().open).toBe(true));
  // What the browser does on Escape.
  dialog().close();
  await waitFor(() => expect(content()).toBeNull());

  press("開く");
  await waitFor(() => expect(dialog().open).toBe(true));
  expect(content()).not.toBeNull();
});

it("tells once of a close that it asked for", async () => {
  const closed = vi.fn();
  render(<Host closed={closed} />);
  press("開く");
  await waitFor(() => expect(dialog().open).toBe(true));
  screen.getByRole("button", { name: "閉じる" }).click();
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(dialog().open).toBe(false);
  expect(closed).toHaveBeenCalledTimes(1);
});
