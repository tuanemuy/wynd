import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readLastRange, rememberRange } from "../lastRange";
import { rangeAround } from "../range";
import { useFirstRange } from "../useFirstRange";
import { HERE, stubGeolocation } from "./geolocation";

const KYOTO = rangeAround({ lat: 35.0089, lng: 135.7663 });
const onFind = vi.fn();
let device: ReturnType<typeof stubGeolocation>;

function Host({ needed = true }: { needed?: boolean }) {
  return <p>{useFirstRange(needed, onFind)}</p>;
}
const state = () => screen.getByRole("paragraph").textContent;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  onFind.mockClear();
  device = stubGeolocation();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("finds the range around the location, whatever was shown last", () => {
  rememberRange(KYOTO);
  render(<Host />);
  expect(state()).toBe("finding");
  device.answer(0, "succeed");
  expect(onFind.mock.calls).toEqual([[rangeAround(HERE)]]);
});

it("finds the last range when the location can't be used", () => {
  rememberRange(KYOTO);
  render(<Host />);
  device.answer(0, "fail");
  expect(onFind.mock.calls).toEqual([[KYOTO]]);
});

it("is unavailable when there is no last range either", () => {
  render(<Host />);
  device.answer(0, "fail");
  expect(onFind).not.toHaveBeenCalled();
  expect(state()).toBe("unavailable");
});

it("does not ask while there is a range", () => {
  render(<Host needed={false} />);
  expect(device.count()).toBe(0);
});

it.each([
  "succeed",
  "fail",
] as const)("stops looking once there is a range, even if the location comes to %s", (outcome) => {
  rememberRange(KYOTO);
  const { rerender } = render(<Host />);
  rerender(<Host needed={false} />);
  device.answer(0, outcome);
  expect(onFind).not.toHaveBeenCalled();
});

it("does not wait forever for an answer, and still takes a late one", () => {
  render(<Host />);
  act(() => vi.advanceTimersByTime(20_000));
  expect(state()).toBe("unavailable");
  device.answer(0, "succeed");
  expect(onFind).toHaveBeenCalledTimes(1);
});

it("ignores an answer that comes after the screen is left", () => {
  const { unmount } = render(<Host />);
  unmount();
  device.answer(0, "succeed");
  device.answer(0, "fail");
  expect(onFind).not.toHaveBeenCalled();
});

it("works without a storage, and with a broken value in it", () => {
  localStorage.setItem("wynd.lastRange", "broken");
  expect(readLastRange()).toBeNull();
  vi.stubGlobal("localStorage", {
    getItem: () => {
      throw new Error("denied");
    },
    setItem: () => {
      throw new Error("full");
    },
  });
  expect(readLastRange()).toBeNull();
  expect(() => rememberRange(KYOTO)).not.toThrow();
});
