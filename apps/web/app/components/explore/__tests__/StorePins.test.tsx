import { act, cleanup, render, screen } from "@testing-library/react";
import { type ComponentProps, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MapContext, type MapHandle } from "../mapHandle";
import { StorePins } from "../StorePins";

/** A screen of 400 by 800, on which a degree is a pixel. */
const map = {
  moving: false,
  /** By the person. */
  moved: false,
  ends: new Set<() => void>(),
  isMoving: () => map.moving,
  project: ({ lat, lng }: { lat: number; lng: number }) => ({ x: lng, y: lat }),
  getContainer: () => ({ clientWidth: 400 }),
  getZoom: () => 15,
  getMaxZoom: () => 19,
  on: () => {},
  off: (_: string, listener: () => void) => map.ends.delete(listener),
  once: (_: string, listener: () => void) => map.ends.add(listener),
  panBy: vi.fn(),
  /** Ends the move, and waits for what comes of it. */
  end: ({ next = false } = {}) => {
    const listeners = [...map.ends];
    map.ends.clear();
    for (const listener of listeners) listener();
    map.moving = next;
    return new Promise(requestAnimationFrame);
  },
};
const marker = { setLngLat: () => marker, addTo: () => marker, remove() {} };
const handle = {
  map,
  isMoved: () => map.moved,
  createMarker: (element: HTMLElement) => {
    document.body.appendChild(element);
    return marker;
  },
} as unknown as MapHandle;

const pin = (id: string, lat: number, lng: number) => ({
  id,
  name: id,
  location: { lat, lng },
  number: 1,
  caption: "",
});
const COVERED = pin("隠れた店", 790, 200);
const FREE = pin("見える店", 300, 100);

function Host(props: Partial<ComponentProps<typeof StorePins>>) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  return (
    <MapContext value={handle}>
      <StorePins
        stores={[COVERED, FREE]}
        selectedId={selectedId}
        onSelect={setSelectedId}
        margin={{ top: 180, side: 90, bottom: 24 }}
        bottomOf={() => 600}
        {...props}
      />
    </MapContext>
  );
}

beforeEach(() => {
  map.moving = false;
  map.moved = false;
  map.ends.clear();
  map.panBy.mockClear();
});
afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

const UNCOVERED = [[[0, 790 - 576]]];

it("moves the map for a selected store that is covered", () => {
  const { rerender } = render(<Host selectedId={FREE.id} />);
  expect(map.panBy).not.toHaveBeenCalled();
  rerender(<Host selectedId={COVERED.id} />);
  expect(map.panBy.mock.calls).toEqual(UNCOVERED);
});

it("waits for the map to arrive at a store that was searched for", async () => {
  map.moving = true;
  render(<Host selectedId={COVERED.id} />);
  expect(map.panBy).not.toHaveBeenCalled();
  await map.end({ next: true });
  expect(map.panBy).not.toHaveBeenCalled();
  await map.end();
  expect(map.panBy.mock.calls).toEqual(UNCOVERED);
});

it("waits again when the map goes back to the same store", async () => {
  const { rerender } = render(<Host selectedId={COVERED.id} fitRequest={0} />);
  map.panBy.mockClear();
  map.moving = true;
  rerender(<Host selectedId={COVERED.id} fitRequest={1} />);
  expect(map.panBy).not.toHaveBeenCalled();
  await map.end();
  expect(map.panBy.mock.calls).toEqual(UNCOVERED);
});

it("leaves the map to a person who moves it on its way", async () => {
  map.moving = true;
  render(<Host selectedId={COVERED.id} />);
  map.moved = true;
  await map.end();
  expect(map.panBy).not.toHaveBeenCalled();
});

it("moves the map that a person had moved for the pin they tap", () => {
  const { rerender } = render(<Host />);
  map.moving = true;
  map.moved = true;
  act(() => screen.getByRole("button", { name: COVERED.name }).click());
  expect(map.panBy.mock.calls).toEqual(UNCOVERED);
  // Where they take it after that stays.
  rerender(<Host stores={[COVERED]} />);
  expect(map.panBy.mock.calls).toEqual(UNCOVERED);
});
