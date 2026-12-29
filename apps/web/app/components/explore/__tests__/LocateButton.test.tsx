import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LocateButton } from "../LocateButton";
import { HERE, stubGeolocation } from "./geolocation";

const [onStart, onLocate, onFail] = [vi.fn(), vi.fn(), vi.fn()];
let device: ReturnType<typeof stubGeolocation>;
const button = () => screen.getByRole("button", { name: "現在地に戻る" });
const isLocating = () => button().getAttribute("aria-busy") === "true";
const tap = () => act(() => button().click());
const at = (shownKey: string) => (
  <LocateButton
    shownKey={shownKey}
    onStart={onStart}
    onLocate={onLocate}
    onFail={onFail}
  />
);
let show: ReturnType<typeof render>["rerender"];

beforeEach(() => {
  vi.clearAllMocks();
  device = stubGeolocation();
  show = render(at("here")).rerender;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("gives the location, and asks once while it waits", () => {
  tap();
  tap();
  expect(device.count()).toBe(1);
  expect(onStart).toHaveBeenCalledTimes(1);
  expect(isLocating()).toBe(true);
  device.answer(0, "succeed");
  expect(onLocate.mock.calls).toEqual([[HERE]]);
  expect(isLocating()).toBe(false);
  expect(onFail).not.toHaveBeenCalled();
});

it("tells that the location can't be used, and can be tried again", () => {
  tap();
  device.answer(0, "fail");
  expect(onFail).toHaveBeenCalledTimes(1);
  expect(isLocating()).toBe(false);
  // The map must not move away later.
  device.answer(0, "succeed");
  expect(onLocate).not.toHaveBeenCalled();

  tap();
  device.answer(1, "succeed");
  expect(onLocate).toHaveBeenCalledTimes(1);
});

it("stops waiting when the map is led elsewhere", () => {
  tap();
  show(at("here"));
  expect(isLocating()).toBe(true);
  show(at("elsewhere"));
  expect(isLocating()).toBe(false);
  device.answer(0, "succeed");
  device.answer(0, "fail");
  expect(onLocate).not.toHaveBeenCalled();
  expect(onFail).not.toHaveBeenCalled();

  tap();
  device.answer(1, "succeed");
  expect(onLocate).toHaveBeenCalledTimes(1);
});
