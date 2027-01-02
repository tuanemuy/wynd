import { act, cleanup, render, screen } from "@testing-library/react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useKept, usePinPress } from "../pinPress";

const canvas = document.createElement("div");
const map = { getCanvasContainer: () => canvas } as unknown as MapLibreMap;
const [pin, other, ground] = ["button", "button", "span"].map((tag) =>
  canvas.appendChild(document.createElement(tag)),
) as [HTMLElement, HTMLElement, HTMLElement];

function Stores({ value }: { value: string }) {
  return <p>{useKept(value, usePinPress(map))}</p>;
}
const point = (type: string, target: EventTarget, pointerId = 1) =>
  act(() => {
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId }));
  });
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  document.body.appendChild(canvas);
});
afterEach(() => {
  cleanup();
  canvas.remove();
  vi.useRealTimers();
});

const show = () => {
  const { rerender } = render(<Stores value="old" />);
  return (value: string) => rerender(<Stores value={value} />);
};

it.each([
  "pointerup",
  "pointercancel",
])("keeps the stores while a pin is pressed, until the click after %s", (end) => {
  const update = show();
  point("pointerdown", pin);
  update("new");
  expect(screen.getByText("old")).toBeTruthy();
  point(end, pin);
  expect(screen.getByText("old")).toBeTruthy();
  pass(100);
  expect(screen.getByText("new")).toBeTruthy();
});

it("keeps them until the last finger on a pin is up", () => {
  const update = show();
  point("pointerdown", pin, 1);
  point("pointerdown", other, 2);
  update("new");
  point("pointerup", pin, 1);
  pass(1000);
  expect(screen.getByText("old")).toBeTruthy();
  point("pointerup", other, 2);
  pass(100);
  expect(screen.getByText("new")).toBeTruthy();
});

it("keeps them for a press that follows another at once", () => {
  const update = show();
  point("pointerdown", pin);
  point("pointerup", pin);
  pass(50);
  point("pointerdown", pin);
  update("new");
  pass(1000);
  expect(screen.getByText("old")).toBeTruthy();
});

it("lets them change while the map is pressed beside the pins", () => {
  const update = show();
  point("pointerdown", ground);
  update("new");
  expect(screen.getByText("new")).toBeTruthy();
});
