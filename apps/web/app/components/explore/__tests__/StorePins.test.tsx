import { act, cleanup, render, screen } from "@testing-library/react";
import { type ComponentProps, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MapContext, type MapHandle, type MoveEvent } from "../mapHandle";
import { StorePins } from "../StorePins";

/** A screen of 400 by 800, on which a degree is a pixel. */
const map = {
  moving: false,
  ends: new Set<(event: MoveEvent) => void>(),
  isMoving: () => map.moving,
  dragPan: { isActive: () => false },
  project: ({ lat, lng }: { lat: number; lng: number }) => ({ x: lng, y: lat }),
  getContainer: () => ({ clientWidth: 400 }),
  getZoom: () => 15,
  getMaxZoom: () => 19,
  on: () => {},
  off: (_: string, listener: (event: MoveEvent) => void) =>
    map.ends.delete(listener),
  once: (_: string, listener: (event: MoveEvent) => void) =>
    map.ends.add(listener),
  panBy: vi.fn(),
  end: (event: MoveEvent = {}) => {
    map.moving = false;
    for (const listener of map.ends) listener(event);
    map.ends.clear();
  },
};
const marker = { setLngLat: () => marker, addTo: () => marker, remove() {} };
const handle = {
  map,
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
  map.ends.clear();
  map.panBy.mockClear();
  map.dragPan.isActive = () => false;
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

it("waits for the map to arrive at a store that was searched for", () => {
  map.moving = true;
  render(<Host selectedId={COVERED.id} />);
  expect(map.panBy).not.toHaveBeenCalled();
  map.end();
  expect(map.panBy.mock.calls).toEqual(UNCOVERED);
});

it("waits again when the map goes back to the same store", () => {
  const { rerender } = render(<Host selectedId={COVERED.id} fitRequest={0} />);
  map.panBy.mockClear();
  map.moving = true;
  rerender(<Host selectedId={COVERED.id} fitRequest={1} />);
  map.end();
  expect(map.panBy.mock.calls).toEqual(UNCOVERED);
});

it.each([
  ["ended the move", { byPerson: true }, false],
  ["is moving the map", {}, true],
] as const)("leaves the map to a person who %s", (_, event, dragging) => {
  map.moving = true;
  render(<Host selectedId={COVERED.id} />);
  map.dragPan.isActive = () => dragging;
  map.end(event);
  expect(map.panBy).not.toHaveBeenCalled();
});

it("does not wait when a pin is tapped, and waits again after that", () => {
  const { rerender } = render(<Host />);
  map.moving = true;
  act(() => screen.getByRole("button", { name: COVERED.name }).click());
  expect(map.panBy.mock.calls).toEqual(UNCOVERED);
  // A second tap selects nothing new.
  act(() => screen.getByRole("button", { name: COVERED.name }).click());
  rerender(<Host fitRequest={1} />);
  expect(map.panBy.mock.calls).toEqual(UNCOVERED);
});
