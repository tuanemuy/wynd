import type { SurveyView } from "@repo/core/application/survey/listSurveys";
import { act, cleanup, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  noticeText,
  renderInRouter,
} from "@/components/bookmark/__tests__/renderInRouter";
import type { Range } from "@/components/explore/range";
import { WorkScreen } from "@/components/ui/WorkScreen";
import { cancelSurveyFn, findSurveyAddressFn, startSurveyFn } from "../action";
import { Surveys } from "../Surveys";

vi.mock("../action", () => ({
  startSurveyFn: vi.fn(),
  cancelSurveyFn: vi.fn(),
  findSurveyAddressFn: vi.fn(),
}));

const map = vi.hoisted(() => ({
  range: null as Range | null,
  fitRequest: 0,
  radiusMeters: 0,
  move: (_: Range | null) => {},
}));
vi.mock("../SurveyMap", () => ({
  SurveyMap: ({
    range,
    fitRequest,
    radiusMeters,
    onMove,
  }: {
    range: Range | null;
    fitRequest: number;
    radiusMeters: number;
    onMove: (shown: Range | null) => void;
  }) => {
    map.range = range;
    map.fitRequest = fitRequest;
    map.radiusMeters = radiusMeters;
    map.move = onMove;
    return null;
  },
}));

const TOWN = { lat: 35.0089, lng: 135.7663 };
const survey = (
  id: string,
  status: SurveyView["status"],
  radiusMeters = 500,
  address: string | null = null,
): SurveyView =>
  ({
    id,
    area: { center: TOWN, radiusMeters },
    address,
    startedAt: new Date("2026-12-12T00:40:00Z"),
    status,
  }) as SurveyView;

let located = true;
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  localStorage.clear();
  vi.mocked(findSurveyAddressFn).mockResolvedValue({
    kind: "SurveyAddress",
    address: null,
  });
  located = true;
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("navigator", {
    geolocation: {
      getCurrentPosition: (
        found: (position: unknown) => void,
        failed: () => void,
      ) =>
        located
          ? found({
              coords: { latitude: TOWN.lat, longitude: TOWN.lng },
            })
          : failed(),
    },
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

/** What the server has by the time the screen loads again. */
let loadAgain = (_: readonly SurveyView[]) => {};
function Work({ given }: { given: readonly SurveyView[] }) {
  const [surveys, setSurveys] = useState(given);
  loadAgain = setSurveys;
  return (
    <WorkScreen title="Auto scan" back={{ to: "/admin", label: "戻る" }}>
      <Surveys surveys={surveys} />
    </WorkScreen>
  );
}
const show = (...given: SurveyView[]) => renderInRouter(<Work given={given} />);
const button = (name: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>("button", { name });
const radio = (name: string) =>
  screen.getByRole<HTMLInputElement>("radio", { name });
const tap = (element: HTMLElement) => act(async () => element.click());
const rows = () =>
  screen.queryAllByRole("listitem").map(({ textContent }) => textContent);
const START = "この範囲で調査を始める";
const STOP = /の調査を停止$/;

describe("the area of a survey", () => {
  it("starts around the device, with 500 m", async () => {
    vi.mocked(startSurveyFn).mockResolvedValue({
      kind: "Started",
      surveyId: "s",
    } as never);
    await show();
    expect(screen.getByText("35.009, 135.766")).toBeTruthy();
    expect(screen.getByText("No scans yet")).toBeTruthy();
    await tap(button(START));
    expect(startSurveyFn).toHaveBeenCalledExactlyOnceWith({
      data: { ...TOWN, radiusMeters: 500 },
    });
    expect(noticeText()).toBe("");
  });

  it("is where the map was moved to, and is fitted with another radius", async () => {
    vi.mocked(startSurveyFn).mockResolvedValue({ kind: "Started" } as never);
    await show();
    const center = { lat: 35.1, lng: 135.8 };
    await act(async () => map.move({ center } as Range));
    expect(screen.getByText("35.100, 135.800")).toBeTruthy();
    await tap(radio("1 km"));
    expect(map.range?.center).toEqual(center);
    expect(map.range?.bounds.north).toBeCloseTo(35.1 + 1000 / 111_195, 4);
    await act(async () => map.move(null));
    await tap(button(START));
    expect(startSurveyFn).toHaveBeenCalledWith({
      data: { ...center, radiusMeters: 1000 },
    });
  });

  it("cannot be started before there is one", async () => {
    located = false;
    await show();
    expect(map.range).toBeNull();
    expect(button(START).disabled).toBe(true);
    await act(async () => map.move({ center: TOWN } as Range));
    expect(button(START).disabled).toBe(false);
  });

  it("is chosen again after it was refused", async () => {
    vi.mocked(startSurveyFn).mockResolvedValue({ kind: "InvalidArea" });
    await show(survey("a", "completed"));
    await tap(button(START));
    expect(screen.getByRole("alert").textContent).toBe(
      "範囲外です。地図の中心と半径を選び直してください。",
    );
    expect(button(START).disabled).toBe(true);
    expect(rows()).toHaveLength(1);
    expect(document.activeElement).toBe(radio("250 m"));
    expect(
      screen
        .getAllByRole<HTMLInputElement>("radio")
        .some(({ checked }) => checked),
    ).toBe(false);

    await tap(radio("500 m"));
    expect(radio("500 m").checked).toBe(true);
    expect(screen.getByRole("alert").textContent).toBe("");
    expect(button(START).disabled).toBe(false);
  });

  it("is taken from an earlier survey, to repeat it", async () => {
    await show(survey("a", "failed", 1000));
    await act(async () => map.move({ center: { lat: 1, lng: 1 } } as Range));
    await tap(button("35.009, 135.766 · 1 kmを地図で見る"));
    await act(async () => map.move(null));
    expect(radio("1 km").checked).toBe(true);
    expect(map.range?.center).toEqual(TOWN);
  });

  it("is shown again from the same survey, after the map was moved", async () => {
    await show(survey("a", "failed", 1000));
    const row = button("35.009, 135.766 · 1 kmを地図で見る");
    await tap(row);
    const { range, fitRequest } = map;
    await act(async () => map.move({ center: { lat: 1, lng: 1 } } as Range));
    await tap(row);
    expect(map.range).toEqual(range);
    expect(map.fitRequest).toBeGreaterThan(fitRequest);
  });

  it("is chosen again by moving the map after it was refused", async () => {
    vi.mocked(startSurveyFn).mockResolvedValue({ kind: "InvalidArea" });
    await show();
    await tap(button(START));
    // Neither a fit nor another size of the map chooses a center.
    await act(async () => map.move(null));
    await act(async () => map.move({ center: TOWN } as Range));
    expect(button(START).disabled).toBe(true);
    for (const center of [
      { ...TOWN, lat: 35.1 },
      { lat: 35.1, lng: 135.8 },
    ]) {
      await act(async () => map.move({ center } as Range));
      expect(screen.getByRole("alert").textContent).toBe("");
      expect(radio("500 m").checked).toBe(true);
      expect(button(START).disabled).toBe(false);
      await tap(button(START));
      expect(button(START).disabled).toBe(true);
    }
  });

  it("is asked for, once, when the device has no location", async () => {
    const guidance = "地図を動かして調査の中心を決めてください。";
    await show(survey("a", "completed"));
    expect(screen.queryByText(guidance)).toBeNull();
    cleanup();

    located = false;
    await show(survey("a", "completed"));
    expect(screen.getAllByText(guidance)).toHaveLength(1);
    await act(async () => map.move({ center: TOWN } as Range));
    expect(screen.queryByText(guidance)).toBeNull();
    cleanup();

    await show();
    expect(screen.getAllByText(guidance)).toHaveLength(1);
  });
});

describe("the name of the area", () => {
  const KIYAMACHI = "京都府京都市中京区木屋町三条1-2";
  const answers = new Map<number, (address: string | null) => void>();
  beforeEach(() => {
    vi.useFakeTimers();
    answers.clear();
    vi.mocked(findSurveyAddressFn).mockImplementation(
      ((input: { data: { lat: number } }) =>
        new Promise((resolve) => {
          answers.set(input.data.lat, (address) =>
            resolve({ kind: "SurveyAddress", address }),
          );
        })) as never,
    );
  });
  afterEach(() => vi.useRealTimers());
  const wait = () => act(() => vi.advanceTimersByTimeAsync(300));
  const answer = (lat: number, address: string | null) =>
    act(async () => answers.get(lat)?.(address));
  const moveTo = (lat: number) =>
    act(async () => map.move({ center: { lat, lng: 135.8 } } as Range));

  it("is the municipality of the address, and the point until it is known", async () => {
    await show();
    expect(screen.getByText("35.009, 135.766")).toBeTruthy();
    await wait();
    expect(findSurveyAddressFn).toHaveBeenCalledExactlyOnceWith({
      data: TOWN,
    });
    await answer(TOWN.lat, KIYAMACHI);
    expect(screen.getByText("京都市中京区")).toBeTruthy();
    // The same center in another circle.
    await tap(radio("1 km"));
    await wait();
    expect(screen.getByText("京都市中京区")).toBeTruthy();
    expect(findSurveyAddressFn).toHaveBeenCalledOnce();
  });

  it("is asked for once the map rests", async () => {
    await show();
    for (const lat of [35.1, 35.2, 35.3]) {
      await moveTo(lat);
      await act(() => vi.advanceTimersByTimeAsync(299));
    }
    expect(findSurveyAddressFn).not.toHaveBeenCalled();
    await wait();
    expect([...answers.keys()]).toEqual([35.3]);
  });

  it("is not taken from an answer for an earlier center", async () => {
    await show();
    await moveTo(35.1);
    await wait();
    await moveTo(35.2);
    await wait();
    await answer(35.2, "東京都渋谷区神南1-1");
    await answer(35.1, KIYAMACHI);
    expect(screen.getByText("渋谷区")).toBeTruthy();
    await moveTo(35.3);
    expect(screen.getByText("35.300, 135.800")).toBeTruthy();
  });

  it("stays the point when nothing can be asked", async () => {
    vi.mocked(findSurveyAddressFn).mockRejectedValue(new Error("down"));
    await show();
    await wait();
    expect(screen.getByText("35.009, 135.766")).toBeTruthy();
    await wait();
    expect(findSurveyAddressFn).toHaveBeenCalledOnce();
  });

  it("names the survey that is being started", async () => {
    let started = (_: unknown) => {};
    vi.mocked(startSurveyFn).mockReturnValue(
      new Promise((resolve) => {
        started = resolve;
      }) as never,
    );
    await show();
    await wait();
    await answer(TOWN.lat, KIYAMACHI);
    await tap(button(START));
    expect(rows()[0]).toMatch(/^木屋町三条 · 500 m/);
    await act(async () => started({ kind: "Started" }));
  });
});

describe("the surveys", () => {
  it("are named by their town, or as much as is known", async () => {
    vi.mocked(cancelSurveyFn).mockResolvedValue({ kind: "Cancelled" });
    await show(
      survey("a", "running", 500, "京都府京都市中京区木屋町三条1-2"),
      survey("b", "completed", 500, "新潟県村上市1-1"),
      survey("c", "completed", 500, "1-2-3"),
    );
    expect(rows().map((text) => text?.split(" · ")[0])).toEqual([
      "木屋町三条",
      "村上市",
      "35.009, 135.766",
    ]);
    await tap(button("木屋町三条 · 500 mの調査を停止"));
    expect(noticeText()).toBe("木屋町三条の調査を停止しました閉じる");
  });

  it("are shown with their area, start and state", async () => {
    await show(
      survey("a", "running"),
      survey("b", "completed", 250),
      survey("c", "cancelled", 1000),
      survey("d", "failed"),
    );
    const at = "12月12日 09:40";
    expect(rows()).toEqual([
      `35.009, 135.766 · 500 m${at}調査中停止`,
      `35.009, 135.766 · 250 m${at}完了`,
      `35.009, 135.766 · 1 km${at}停止済み`,
      `35.009, 135.766 · 500 m${at}失敗`,
    ]);
  });

  it("show the one that is being started, once", async () => {
    let answer = (_: unknown) => {};
    vi.mocked(startSurveyFn).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }) as never,
    );
    await show();
    await tap(button(START));
    await tap(button(START));
    expect(startSurveyFn).toHaveBeenCalledOnce();
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toContain("調査中");
    expect(screen.queryByRole("button", { name: STOP })).toBeNull();
    await act(async () => answer({ kind: "Started" }));
  });

  it("take the new one back when it could not be started", async () => {
    vi.mocked(startSurveyFn).mockRejectedValue(new Error("down"));
    await show();
    await tap(button(START));
    expect(rows()).toEqual([]);
    expect(noticeText()).toBe("調査を始められませんでした再読み込み");
  });

  it("show at once that one is stopped", async () => {
    let answer = (_: unknown) => {};
    vi.mocked(cancelSurveyFn).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }) as never,
    );
    await show(survey("a", "running"), survey("b", "running"));
    const [first] = screen.getAllByRole("button", { name: STOP });
    if (first) await tap(first);
    expect(rows()[0]).toContain("停止済み");
    expect(rows()[1]).toContain("調査中");
    await act(async () => answer({ kind: "Cancelled" }));
  });

  it("are stopped, and the title takes the focus of the button", async () => {
    vi.mocked(cancelSurveyFn).mockImplementation(async () => {
      loadAgain([survey("a", "cancelled")]);
      return { kind: "Cancelled" };
    });
    await show(survey("a", "running"));
    button(STOP).focus();
    await tap(button(STOP));
    expect(cancelSurveyFn).toHaveBeenCalledExactlyOnceWith({
      data: { surveyId: "a" },
    });
    expect(rows()[0]).toContain("停止済み");
    expect(noticeText()).toBe("35.009, 135.766の調査を停止しました閉じる");
    expect(document.activeElement?.textContent).toBe("Auto scan");
  });

  it.each([
    "NotRunning",
    "NotFound",
  ] as const)("tell that one had ended, with its latest state: %s", async (kind) => {
    vi.mocked(cancelSurveyFn).mockImplementation(async () => {
      loadAgain([survey("a", "completed")]);
      return { kind };
    });
    await show(survey("a", "running"));
    await tap(button(STOP));
    const [row] = screen.getAllByRole("listitem");
    expect(row && within(row).getByText("完了")).toBeTruthy();
    expect(noticeText()).toBe("この調査はすでに終了しました再読み込み");
  });

  it("leave it to the next screen to say that only admins stop them", async () => {
    vi.mocked(cancelSurveyFn).mockResolvedValue({ kind: "Forbidden" });
    await show(survey("a", "running"));
    await tap(button(STOP));
    expect(cancelSurveyFn).toHaveBeenCalledOnce();
    expect(noticeText()).toBe("");
  });

  it.each([
    { kind: "Conflict" as const },
    null,
  ])("go on when they could not be stopped: %j", async (result) => {
    vi.mocked(cancelSurveyFn).mockImplementation(async () => {
      if (result === null) throw new Error("down");
      return result;
    });
    await show(survey("a", "running"));
    await tap(button(STOP));
    expect(rows()[0]).toContain("調査中");
    expect(noticeText()).toBe("調査を停止できませんでした再読み込み");
    expect(button(STOP)).toBeTruthy();
  });
});
