"use client";

import type { SurveyView } from "@repo/core/application/survey/listSurveys";
import { SurveyId } from "@repo/core/domain/shared/id";
import { useId, useOptimistic, useRef, useState } from "react";
import { NoticeToast } from "@/components/bookmark/NoticeToast";
import type { Notice } from "@/components/bookmark/notice";
import { useRecords } from "@/components/bookmark/useRecords";
import {
  type Location,
  type Range,
  rangeAround,
} from "@/components/explore/range";
import { useFirstRange } from "@/components/explore/useFirstRange";
import { buttonClass } from "@/components/ui/Button";
import { SectionCount, SectionHeading } from "@/components/ui/SectionHeading";
import { cancelSurveyFn, startSurveyFn } from "../action";
import { displayRadius, municipalityAt, reportedAt, townOf } from "../display";
import { SurveyMap } from "../SurveyMap";
import { useSurveyAddress } from "./useSurveyAddress";

const RADII = [250, 500, 1000];
const DEFAULT_RADIUS = 500;

const STATUS_DISPLAY: Readonly<
  Record<
    SurveyView["status"],
    Readonly<{ label: string; dot: string; text: string }>
  >
> = {
  running: { label: "調査中", dot: "bg-new", text: "" },
  completed: { label: "完了", dot: "bg-done", text: "text-muted" },
  cancelled: { label: "停止済み", dot: "bg-dock-idle", text: "text-muted" },
  failed: { label: "失敗", dot: "bg-urgent", text: "text-urgent" },
};

const reload = (message: string): Notice => ({ message, action: "reload" });
const NOT_STARTED = reload("調査を始められませんでした");
const NOT_STOPPED = reload("調査を停止できませんでした");
const ENDED_BEFORE = reload("この調査はすでに終了しました");
const stopped = (survey: SurveyView): Notice => ({
  message: `${townOf(survey)}の調査を停止しました`,
  action: "close",
});

const CHOOSE_CENTER = "地図を動かして調査の中心を決めてください。";

/** Shown while the survey is being started. */
const STARTING = SurveyId.create("starting");

type Change =
  | Readonly<{ kind: "start"; survey: SurveyView }>
  | Readonly<{ kind: "stop"; id: SurveyId }>;

const changed = (surveys: readonly SurveyView[], change: Change) =>
  change.kind === "start"
    ? [change.survey, ...surveys]
    : surveys.map((survey) =>
        survey.id === change.id
          ? { ...survey, status: "cancelled" as const }
          : survey,
      );

/** Where an admin has an area searched for stores, and the latest searches. */
export function Surveys({ surveys }: { surveys: readonly SurveyView[] }) {
  const { change, notice, setNotice, pending } = useRecords();
  const [shown, show] = useOptimistic(surveys, changed);
  const [range, setRange] = useState<Range | null>(null);
  const [fitRequest, setFitRequest] = useState(0);
  const [moved, setMoved] = useState<Range | null>(null);
  const [radius, setRadius] = useState(DEFAULT_RADIUS);
  /** The area was refused, and no other one is chosen since. */
  const [refused, setRefused] = useState(false);
  const radii = useRef<HTMLFieldSetElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const errorId = useId();
  const center = (moved ?? range)?.center ?? null;
  const address = useSurveyAddress(center);
  const starting = pending.includes(STARTING);
  const showCircle = (around: Location, radiusMeters: number) => {
    setRange(rangeAround(around, radiusMeters));
    // The map can have been moved away from the same range.
    setFitRequest((request) => request + 1);
  };
  const firstRange = useFirstRange(center === null, (found) =>
    showCircle(found.center, radius),
  );

  const chooseRadius = (next: number) => {
    setRadius(next);
    setRefused(false);
    if (center) showCircle(center, next);
  };
  const showArea = ({ area }: SurveyView) => {
    setRadius(area.radiusMeters);
    setRefused(false);
    showCircle(area.center, area.radiusMeters);
    top.current?.scrollIntoView({ block: "center" });
  };

  const move = (shown: Range | null) => {
    setMoved(shown);
    // The map also tells of moves that keep its center, such as a new size.
    if (
      shown &&
      (shown.center.lat !== center?.lat || shown.center.lng !== center.lng)
    ) {
      setRefused(false);
    }
  };

  const start = () => {
    if (!center) return;
    const area = { center, radiusMeters: radius } as SurveyView["area"];
    change({
      target: STARTING,
      optimistic: () =>
        show({
          kind: "start",
          survey: {
            id: STARTING,
            area,
            address: address as SurveyView["address"],
            startedAt: new Date(),
            status: "running",
          },
        }),
      send: () => startSurveyFn({ data: { ...center, radiusMeters: radius } }),
      outcome: (result) => {
        if (result?.kind === "InvalidArea") {
          setRefused(true);
          radii.current?.querySelector("input")?.focus();
        }
        return result === null ? NOT_STARTED : null;
      },
    });
  };
  const stop = (survey: SurveyView) =>
    change({
      target: survey.id,
      optimistic: () => show({ kind: "stop", id: survey.id }),
      send: () => cancelSurveyFn({ data: { surveyId: survey.id } }),
      outcome: (result) => {
        switch (result?.kind) {
          case "Cancelled":
            return stopped(survey);
          case "NotRunning":
          case "NotFound":
            return ENDED_BEFORE;
          case "Forbidden":
            // The screen that takes the place of this one says so.
            return null;
          default:
            return NOT_STOPPED;
        }
      },
    });

  return (
    <div className="space-y-3">
      <div ref={top} className="space-y-3">
        <SectionHeading title="Scan area">
          <SectionCount>
            {center ? municipalityAt(center, address) : ""}
          </SectionCount>
        </SectionHeading>
        <SurveyMap
          range={range}
          fitRequest={fitRequest}
          radiusMeters={radius}
          onMove={move}
        />
        <fieldset
          ref={radii}
          aria-describedby={refused ? errorId : undefined}
          className="flex items-center gap-2"
        >
          <legend className="float-left w-[52px] shrink-0 text-body-strong">
            半径
          </legend>
          <div className="grid grow grid-cols-[90fr_90fr_94fr] gap-2">
            {RADII.map((option) => (
              <label
                key={option}
                className="flex h-11 cursor-pointer items-center justify-center rounded-card bg-surface text-control hover:bg-pale active:opacity-70 has-checked:bg-dock has-checked:text-surface has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-dock"
              >
                <input
                  type="radio"
                  name="radius"
                  className="sr-only"
                  checked={!refused && radius === option}
                  onChange={() => chooseRadius(option)}
                />
                {displayRadius(option)}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <p
        id={errorId}
        role="alert"
        className="text-control text-urgent empty:hidden"
      >
        {refused ? "範囲外です。地図の中心と半径を選び直してください。" : null}
      </p>
      {/* Without a history, the card in its place says so. */}
      {center === null && firstRange === "unavailable" && shown.length > 0 ? (
        <p className="text-control text-muted">{CHOOSE_CENTER}</p>
      ) : null}
      <button
        type="button"
        disabled={refused || center === null}
        aria-busy={starting}
        onClick={start}
        className={`${buttonClass("primary")} aria-busy:opacity-70 disabled:pointer-events-none disabled:bg-line disabled:text-muted`}
      >
        この範囲で調査を始める
      </button>
      <SectionHeading title="Scan history">
        <SectionCount>新しい順</SectionCount>
      </SectionHeading>
      {shown.length === 0 ? (
        <div className="rounded-20 bg-surface p-4">
          <h3
            lang="en"
            className="font-latin text-body-strong font-semibold tracking-latin"
          >
            No scans yet
          </h3>
          <p className="mt-2 text-control text-muted">{CHOOSE_CENTER}</p>
        </div>
      ) : (
        <ul
          aria-live="polite"
          className="space-y-3 rounded-20 bg-surface py-4 pr-6 pl-4"
        >
          {shown.map((survey) => (
            <Row
              key={survey.id}
              survey={survey}
              onShow={() => showArea(survey)}
              onStop={() => stop(survey)}
            />
          ))}
        </ul>
      )}
      <NoticeToast
        notice={notice}
        onDone={() => setNotice(null)}
        place="bottom"
      />
    </div>
  );
}

function Row({
  survey,
  onShow,
  onStop,
}: {
  survey: SurveyView;
  onShow: () => void;
  onStop: () => void;
}) {
  const { id, area, startedAt, status } = survey;
  const { label, dot, text } = STATUS_DISPLAY[status];
  const town = townOf(survey);
  const radius = displayRadius(area.radiusMeters);
  const name = `${town} · ${radius}`;
  const isStoppable = status === "running" && id !== STARTING;
  return (
    <li className="flex min-h-[41px] items-center gap-1.5">
      <button
        type="button"
        aria-label={`${name}を地図で見る`}
        onClick={onShow}
        className="-my-[1.5px] min-h-11 min-w-0 grow rounded-12 text-left hover:opacity-70 active:opacity-70"
      >
        <span className="block text-body-strong">
          {town}
          <span className="[word-spacing:3.75px]">{" · "}</span>
          {radius}
        </span>
        <span className="mt-0.5 block text-caption text-muted [word-spacing:2.5px]">
          {reportedAt(startedAt)}
        </span>
      </button>
      <span className={`size-[7px] shrink-0 rounded-999 ${dot}`} />
      <span
        className={`shrink-0 text-control ${text} ${isStoppable ? "" : "w-[66px]"}`}
      >
        {label}
      </span>
      {isStoppable ? (
        <button
          type="button"
          aria-label={`${name}の調査を停止`}
          onClick={onStop}
          className="group -my-1.5 mr-0.5 flex h-11 w-[65px] shrink-0 items-center rounded-card active:opacity-70"
        >
          <span className="flex h-[37px] grow items-center justify-center rounded-card bg-dock text-control text-surface group-hover:bg-selected">
            停止
          </span>
        </button>
      ) : null}
    </li>
  );
}
