import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Locate } from "../Locate";
import { readLastRange, rememberRange } from "../lastRange";
import { rangeAround } from "../range";

const HERE = { latitude: 35, longitude: 139 };
const KYOTO = rangeAround({ lat: 35.0089, lng: 135.7663 });

type Request = {
  succeed: () => void;
  fail: () => void;
};
let requests: Request[];
const onLocate = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  onLocate.mockClear();
  requests = [];
  vi.stubGlobal("navigator", {
    geolocation: {
      getCurrentPosition: (
        succeed: (position: { coords: typeof HERE }) => void,
        fail: () => void,
      ) => {
        requests.push({ succeed: () => succeed({ coords: HERE }), fail });
      },
    },
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const request = (n: number) => {
  const found = requests[n];
  if (!found) throw new Error(`No request ${n}`);
  return found;
};

it("opens the range around the location, whatever was shown last", () => {
  rememberRange(KYOTO);
  render(<Locate onLocate={onLocate} />);
  expect(screen.getByRole("status").textContent).toContain(
    "Finding your location…",
  );

  act(() => request(0).succeed());

  expect(onLocate.mock.calls).toEqual([[rangeAround({ lat: 35, lng: 139 })]]);
});

it("opens the last range when the location can't be used", () => {
  rememberRange(KYOTO);
  render(<Locate onLocate={onLocate} />);
  act(() => request(0).fail());
  expect(onLocate.mock.calls).toEqual([[KYOTO]]);
});

it("asks for a location when there is no last range either, and tries again", () => {
  render(<Locate onLocate={onLocate} />);
  act(() => request(0).fail());
  expect(onLocate).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toContain("Choose a location");

  act(() => screen.getByRole("button", { name: "現在地を使う" }).click());
  expect(screen.getByRole("status").textContent).toContain("Finding");
  act(() => request(1).succeed());
  expect(onLocate).toHaveBeenCalledTimes(1);
});

it("does not wait forever for an answer, and still takes a late one", () => {
  render(<Locate onLocate={onLocate} />);
  act(() => vi.advanceTimersByTime(20_000));
  expect(screen.getByRole("alert")).toBeTruthy();
  act(() => request(0).succeed());
  expect(onLocate).toHaveBeenCalledTimes(1);
});

it("ignores an answer that comes after the screen is left", () => {
  const { unmount } = render(<Locate onLocate={onLocate} />);
  unmount();
  request(0).succeed();
  request(0).fail();
  expect(onLocate).not.toHaveBeenCalled();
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
