import { act, cleanup, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, expect, it, vi } from "vitest";
import type { MapHandle } from "@/components/explore/mapHandle";
import { SurveyMap } from "../SurveyMap";

const camera = vi.hoisted(() => ({
  lat: 0,
  zoom: 15,
  onMove: () => {},
  fitRequest: undefined as number | undefined,
}));
vi.mock("@/components/explore/MapLayer", () => ({
  MapLayer: function Fake({
    fitRequest,
    onHandle,
  }: {
    fitRequest?: number;
    onHandle: (handle: MapHandle) => void;
  }) {
    camera.fitRequest = fitRequest;
    // biome-ignore lint/correctness/useExhaustiveDependencies: a map is made once
    useEffect(() => {
      const map = {
        on: (_: string, onMove: () => void) => {
          camera.onMove = onMove;
        },
        off: () => {},
        getCenter: () => ({ lat: camera.lat, lng: 0 }),
        getZoom: () => camera.zoom,
      };
      onHandle({ map } as unknown as MapHandle);
    }, []);
    return null;
  },
}));
afterEach(cleanup);

const show = (radiusMeters: number) => (
  <SurveyMap
    range={null}
    fitRequest={7}
    radiusMeters={radiusMeters}
    onMove={() => {}}
  />
);
const size = () => {
  const circle = screen
    .getByRole("region")
    .querySelector<HTMLElement>("[style]");
  return [circle?.style.width, circle?.style.height];
};

it("draws the area as large as it is on the map", async () => {
  // A pixel is 40,075,017 m / (512 * 2 ** 15) = 2.3887 m at the equator.
  const { rerender } = render(show(500));
  expect(size()).toEqual(["419px", "419px"]);
  rerender(show(250));
  expect(size()).toEqual(["209px", "209px"]);
  camera.zoom = 14;
  act(() => camera.onMove());
  expect(size()).toEqual(["105px", "105px"]);
  // Half as many meters there.
  camera.lat = 60;
  act(() => camera.onMove());
  expect(size()).toEqual(["209px", "209px"]);
});

it("has the map fit the area again when asked to", () => {
  render(show(500));
  expect(camera.fitRequest).toBe(7);
});
