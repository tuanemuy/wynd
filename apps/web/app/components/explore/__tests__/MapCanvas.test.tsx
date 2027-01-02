import { cleanup, render } from "@testing-library/react";
import { type ComponentProps, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MapCanvas } from "../map";
import type { MapHandle } from "../mapHandle";
import { formatRange, type Range, rangeAround } from "../range";

type Camera = { lat: number; lng: number; zoom: number };
type End = { originalEvent?: unknown; byPerson?: true };

/** A map without a picture, which a test moves. */
const { maps, FakeMap } = vi.hoisted(() => {
  const gesture = () => ({
    isActive: () => false,
    isEnabled: () => true,
    disableRotation: () => {},
  });
  class FakeMap {
    camera: Camera = { lat: 0, lng: 0, zoom: 5 };
    listeners = new Map<string, Set<(event: End) => void>>();
    dragPan = gesture();
    scrollZoom = gesture();
    touchZoomRotate = gesture();
    keyboard = gesture();
    fitBounds = vi.fn();
    easeTo = vi.fn();
    stop = vi.fn();
    remove = () => {};
    getContainer = () => ({ clientHeight: 800 });
    getCanvasContainer = () => document.createElement("div");
    getCenter = () => this.camera;
    getZoom = () => this.camera.zoom;
    getBounds = () => ({
      getSouth: () => this.camera.lat - 0.01,
      getNorth: () => this.camera.lat + 0.01,
      getWest: () => this.camera.lng - 0.01,
      getEast: () => this.camera.lng + 0.01,
    });
    constructor() {
      maps.push(this);
    }
    on(type: string, listener: (event: End) => void) {
      const all = this.listeners.get(type) ?? new Set();
      this.listeners.set(type, all.add(listener));
    }
    off(type: string, listener: (event: End) => void) {
      this.listeners.get(type)?.delete(listener);
    }
    fire(type: string, event: End = {}) {
      for (const listener of this.listeners.get(type) ?? []) listener(event);
    }
    move(camera: Camera, end: End) {
      this.fire("movestart", end);
      this.camera = camera;
      this.fire("moveend", end);
    }
  }
  const maps: FakeMap[] = [];
  return { maps, FakeMap };
});
vi.mock("maplibre-gl", () => ({
  Map: FakeMap,
  addProtocol: () => {},
  setWorkerUrl: () => {},
}));

const BY_HAND = { originalEvent: {} };
const A = { lat: 35, lng: 135, zoom: 14 };
const B = { lat: 35.1, lng: 135, zoom: 14 };
const HOME = rangeAround({ lat: 34, lng: 134 });
const STATION = rangeAround({ lat: 36, lng: 136 });

const onRangeMove = vi.fn<(range: Range) => void>();
const onMoveStart = vi.fn();
const onMove = vi.fn<(range: Range | null) => void>();
type Props = Partial<ComponentProps<typeof MapCanvas>> & { follows?: boolean };
/** `follows`: the range goes where the person moves the map. */
function Host({ follows = true, ...props }: Props) {
  const [handle, setHandle] = useState<MapHandle | null>(null);
  return (
    <MapCanvas
      range={HOME}
      location={null}
      {...(follows ? { onRangeMove } : { onMove })}
      onFail={() => {}}
      {...props}
      handle={handle}
      onHandle={setHandle}
    />
  );
}
const show = (props: Props = {}) => {
  const { rerender } = render(<Host {...props} />);
  const map = maps.at(-1);
  if (!map) throw new Error("No map");
  expect(map.fitBounds).toHaveBeenCalledTimes(1);
  map.fitBounds.mockClear();
  return { map, update: (next: Props) => rerender(<Host {...next} />) };
};
const movedRange = (call: number) => {
  const range = onRangeMove.mock.calls[call]?.[0];
  if (!range) throw new Error("No range");
  return range;
};

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it("tells where the person moved the map, and not where the app did", () => {
  const { map } = show({ onMoveStart });
  map.move(A, {});
  expect(onMoveStart).not.toHaveBeenCalled();
  expect(onRangeMove).not.toHaveBeenCalled();
  map.move(A, BY_HAND);
  map.move(B, { byPerson: true });
  map.move(A, {});
  expect(onMoveStart).toHaveBeenCalledTimes(2);
  expect(onRangeMove.mock.calls.map(([{ center }]) => center.lat)).toEqual([
    A.lat,
    B.lat,
  ]);
});

it("knows the person by the gesture when the move ends without an event", () => {
  const { map } = show();
  map.scrollZoom.isActive = () => true;
  map.fire("movestart");
  map.scrollZoom.isActive = () => false;
  map.camera = A;
  map.fire("moveend");
  expect(onRangeMove).toHaveBeenCalledTimes(1);
});

it("stays where the person moved it when the ranges come back late", () => {
  const { map, update } = show();
  map.move(A, BY_HAND);
  map.move(B, BY_HAND);
  update({ range: movedRange(0) });
  update({ range: movedRange(1) });
  expect(map.easeTo).not.toHaveBeenCalled();
  expect(map.fitBounds).not.toHaveBeenCalled();

  update({ range: STATION });
  expect(map.fitBounds).toHaveBeenCalledTimes(1);
});

it("goes to a range that it was once moved to, after it was led elsewhere", () => {
  const { map, update } = show();
  map.move(A, BY_HAND);
  update({ range: STATION });
  map.camera = B;
  update({ range: movedRange(0) });
  expect(map.easeTo).toHaveBeenCalledTimes(1);
});

it("goes where it is led while a finger only rests on it", () => {
  const { map, update } = show();
  map.dragPan.isActive = () => true;
  update({ range: STATION });
  expect(map.fitBounds).toHaveBeenCalledTimes(1);
  map.move(A, {});
  expect(onRangeMove).not.toHaveBeenCalled();
  // That would take the map out of the hand.
  expect(map.stop).not.toHaveBeenCalled();
});

it("tells where a move was when a new size of the map ends it", () => {
  const { map } = show({ onMoveStart });
  map.fire("movestart", BY_HAND);
  map.move(A, {});
  expect(onMoveStart).toHaveBeenCalledTimes(1);
  expect(onRangeMove).toHaveBeenCalledTimes(1);
  map.move(B, {});
  expect(onRangeMove).toHaveBeenCalledTimes(1);
});

it.each([
  true,
  false,
])("leaves a slide where it is led elsewhere, without a word about it (the range follows: %s)", (follows) => {
  const { map, update } = show({ follows });
  onMove.mockClear();
  map.fitBounds.mockImplementation(() => map.fire("moveend", BY_HAND));
  map.fire("movestart", BY_HAND);
  // A hand that moves the map would go on.
  map.stop.mockImplementation(() => map.fire("moveend", BY_HAND));
  update({ range: STATION, follows });
  expect(map.stop).toHaveBeenCalledTimes(1);
  expect(map.fitBounds).toHaveBeenCalledTimes(1);
  map.move(A, {});
  expect(onRangeMove).not.toHaveBeenCalled();
  expect(onMove.mock.calls).toEqual(follows ? [] : [[null]]);
});

it("ends a zoom of the wheel before it goes where it is led", () => {
  const { map, update } = show();
  map.scrollZoom.isActive = () => true;
  map.fire("movestart");
  map.stop.mockImplementation(() => {
    expect(map.fitBounds).not.toHaveBeenCalled();
    map.fire("moveend", BY_HAND);
  });
  update({ range: STATION });
  expect(map.stop).toHaveBeenCalledTimes(1);
  expect(map.fitBounds).toHaveBeenCalledTimes(1);
  expect(onRangeMove).not.toHaveBeenCalled();
});

it("slides on when something else covers it", () => {
  const { map, update } = show();
  map.fire("movestart", BY_HAND);
  update({ covered: { top: 10, side: 0, bottom: 0 } });
  expect(map.fitBounds).not.toHaveBeenCalled();
});

it("keeps what the person moved it to when something else covers it", () => {
  const covered = { top: 10, side: 0, bottom: 0 };
  const { map, update } = show();
  update({ covered });
  expect(map.fitBounds).toHaveBeenCalledTimes(1);
  map.move(A, BY_HAND);
  update({ covered: { ...covered, top: 20 } });
  expect(map.fitBounds).toHaveBeenCalledTimes(1);
});

it("tells every move after one of the person until the next fit, where the range does not follow", () => {
  const { map, update } = show({ follows: false });
  onMove.mockClear();
  map.move(A, {});
  expect(onMove).not.toHaveBeenCalled();
  map.move(A, BY_HAND);
  map.move(B, {});
  expect(
    onMove.mock.calls.map(([range]) => range && formatRange(range)),
  ).toEqual([
    "35,135,34.99,134.99,35.01,135.01,14",
    "35.1,135,35.09,134.99,35.11,135.01,14",
  ]);
  update({ range: STATION, follows: false });
  expect(map.fitBounds).toHaveBeenCalledTimes(1);
  expect(onMove).toHaveBeenLastCalledWith(null);
});
