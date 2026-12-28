import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LocateButton } from "../LocateButton";
import { HERE, stubGeolocation } from "./geolocation";

const onLocate = vi.fn();
let device: ReturnType<typeof stubGeolocation>;
const button = () => screen.getByRole("button", { name: "現在地に戻る" });
const tap = () => act(() => button().click());

beforeEach(() => {
  onLocate.mockClear();
  device = stubGeolocation();
  render(<LocateButton onLocate={onLocate} />);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("gives the location, and asks once while it waits", () => {
  tap();
  tap();
  expect(device.count()).toBe(1);
  expect(button().getAttribute("aria-busy")).toBe("true");
  device.answer(0, "succeed");
  expect(onLocate.mock.calls).toEqual([[HERE]]);
  expect(button().getAttribute("aria-busy")).toBe("false");
});

it("says that the location can't be used, and can be tried again", () => {
  tap();
  device.answer(0, "fail");
  expect(screen.getByRole("status").textContent).toContain(
    "現在地が使えません",
  );
  // The map must not move away later.
  device.answer(0, "succeed");
  expect(onLocate).not.toHaveBeenCalled();

  tap();
  expect(screen.getByRole("status").textContent).toBe("");
  device.answer(1, "succeed");
  expect(onLocate).toHaveBeenCalledTimes(1);
});
