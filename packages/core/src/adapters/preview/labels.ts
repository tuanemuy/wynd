import { MAP_COLORS } from "@repo/core/look";
import type { Box, NamedRun, Point, Streets } from "./streets";
import type { Typeface } from "./text";

const PLACE = { size: 62, tracking: 13, stroke: 8 };
const RUN = { size: 34, tracking: 14, stroke: 6 };
const RUNS = 3;
/** Kept free around a label. */
const GAP = 10;

/** Upright characters, which can stand one below the other. */
const STACKS = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+$/u;

type Label = Readonly<{ text: string; box: Box }> &
  (
    | Readonly<{ kind: "place" }>
    | Readonly<{
        kind: "run";
        water: boolean;
        middle: Point;
        /** Of the line, or `null` for characters one below the other. */
        degrees: number | null;
      }>
  );

export type Labels = Readonly<{
  texts: readonly string[];
  draw(typeface: Typeface): string;
}>;

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const within = (a: Box, b: Box) =>
  a.left >= b.left &&
  a.right <= b.right &&
  a.top >= b.top &&
  a.bottom <= b.bottom;
const around = ({ x, y }: Point, width: number, height: number): Box => ({
  left: x - width / 2 - GAP,
  top: y - height / 2 - GAP,
  right: x + width / 2 + GAP,
  bottom: y + height / 2 + GAP,
});

const lengthOf = ({ from, to }: NamedRun) =>
  Math.hypot(to.x - from.x, to.y - from.y);

/** Every character counts as one of full width. */
const roomOf = (text: string, { size, tracking }: typeof PLACE) =>
  [...text].length * (size + tracking) - tracking;

function runLabel(run: NamedRun): Label | null {
  const { name, water, from, to } = run;
  const room = roomOf(name, RUN);
  if (lengthOf(run) < room + GAP * 2) return null;
  const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const label = { kind: "run", text: name, water, middle } as const;
  if (Math.abs(dy) > Math.abs(dx) * 2 && STACKS.test(name)) {
    return { ...label, degrees: null, box: around(middle, RUN.size, room) };
  }
  const slope = (Math.atan2(dy, dx) * 180) / Math.PI;
  const degrees = slope > 90 ? slope - 180 : slope < -90 ? slope + 180 : slope;
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  return {
    ...label,
    degrees,
    box: around(
      middle,
      room * cos + RUN.size * sin,
      room * sin + RUN.size * cos,
    ),
  };
}

/**
 * Picks the name of one place, and those of the longest streets, where they
 * touch neither the edge, nor the store, nor each other.
 */
export function placeLabels(
  { places, runs }: Pick<Streets, "places" | "runs">,
  box: Box,
  store: Box,
): Labels {
  const placed: Label[] = [];
  const fits = (label: Label) =>
    within(label.box, box) &&
    !overlaps(label.box, store) &&
    !placed.some((other) => overlaps(label.box, other.box));

  const place = places
    .map(
      ({ name, at }): Label => ({
        kind: "place",
        text: name,
        box: around(at, roomOf(name, PLACE), PLACE.size),
      }),
    )
    .find(fits);
  if (place) placed.push(place);

  const names = new Set<string>();
  for (const run of [...runs].sort((a, b) => lengthOf(b) - lengthOf(a))) {
    if (names.size === RUNS) break;
    const label = names.has(run.name) ? null : runLabel(run);
    if (label && fits(label)) {
      names.add(run.name);
      placed.push(label);
    }
  }

  return {
    texts: placed.map(({ text }) => text),
    draw: (typeface) => placed.map((label) => draw(label, typeface)).join(""),
  };
}

/** From the baseline up to the middle of a character. */
const MIDDLE = 0.38;

function draw(label: Label, typeface: Typeface): string {
  const { text, box } = label;
  const look = label.kind === "place" ? PLACE : RUN;
  const color =
    label.kind === "run" && label.water
      ? MAP_COLORS.waterLabel
      : MAP_COLORS.label;
  const path = (transform: string, d: string) =>
    `<path transform="${transform}" d="${d}" fill="${color}" stroke="${MAP_COLORS.halo}" stroke-width="${look.stroke}" stroke-linejoin="round" paint-order="stroke"/>`;

  if (label.kind === "run" && label.degrees === null) {
    const step = look.size + look.tracking;
    return [...text]
      .map((character, i) => {
        const { path: d, width } = typeface.line(character, look.size);
        const y = box.top + GAP + look.size / 2 + i * step;
        return path(
          `translate(${label.middle.x - width / 2} ${y + look.size * MIDDLE})`,
          d,
        );
      })
      .join("");
  }
  const { path: d, width } = typeface.line(text, look.size, look.tracking);
  const x = (box.left + box.right) / 2;
  const y = (box.top + box.bottom) / 2;
  const degrees = label.kind === "run" ? label.degrees : 0;
  return path(
    `translate(${x} ${y}) rotate(${degrees}) translate(${-(width - look.tracking) / 2} ${look.size * MIDDLE})`,
    d,
  );
}
