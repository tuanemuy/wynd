import {
  linesAfter,
  quoted,
  replaceStatements,
} from "@repo/core/adapters/d1/loadStatements";
import { AREA_ENDS, toLocationText } from "@repo/core/adapters/d1/locationText";
import { LOCATION_KINDS } from "@repo/core/domain/store/ports/placeDirectory";

const HEADER = "kind,label,reading,area,area_reading,lat,lng,radius";
/** More than any prefecture needs. */
const MAX_RADIUS_METERS = 200_000;
const COLUMNS = [
  "id",
  "kind",
  "label",
  "area",
  "search_label",
  "search_reading",
  "search_area",
  "search_address",
  "lat",
  "lng",
  "radius_meters",
];

const AREA_END = new RegExp(
  `(?:${[...AREA_ENDS.label, ...AREA_ENDS.reading].join("|")})$`,
);

const unique = (texts: readonly string[]) => [...new Set(texts)];
/** Addresses often leave out the district. */
const withoutDistrict = (parts: readonly string[]) =>
  parts.filter((part) => !part.endsWith("郡"));
const from = (parts: readonly string[]) =>
  parts.map((_, start) => parts.slice(start));
const upTo = (parts: readonly string[]) =>
  parts.map((_, last) => parts.slice(0, last + 1));

/** 群馬県高崎市 is 群馬高崎市, 群馬県高崎 and 群馬高崎 as well. */
const writtenAs = (parts: readonly string[]): string[] =>
  parts.reduce(
    (starts, part) =>
      starts.flatMap((start) =>
        [part, part.replace(AREA_END, "")].map((each) => `${start}${each}`),
      ),
    [""],
  );

/** Each between line breaks, which tell where one starts and ends. */
const lines = (texts: readonly string[]) => `\n${unique(texts).join("\n")}\n`;

function toValues(line: string, number: number): string {
  const [kind, label, reading, area, areaReading, ...numbers] = line.split(",");
  const [lat, lng, radius, ...rest] = numbers.map((text) =>
    Number(text || Number.NaN),
  );
  if (
    !LOCATION_KINDS.some((known) => known === kind) ||
    !label?.trim() ||
    !(Math.abs(lat ?? Number.NaN) <= 90) ||
    !(Math.abs(lng ?? Number.NaN) <= 180) ||
    !(Number.isInteger(radius) && Number(radius) >= 1) ||
    Number(radius) > MAX_RADIUS_METERS ||
    rest.length > 0
  ) {
    throw new Error(`Line ${number} is not a location: ${line}`);
  }
  const parts = (area ?? "").split(" ");
  const ways = [parts, withoutDistrict(parts)];
  const within = ways.flatMap(upTo).flatMap(from).flatMap(writtenAs);
  // For a station the prefecture is enough.
  const before =
    kind === "station" ? within : ways.flatMap(from).flatMap(writtenAs);
  const written = toLocationText(label);
  // 字 is a part of other names as well, so it only goes from the start.
  const name = written.replace(/^字/, "");
  const searched = [
    name,
    reading ?? "",
    lines([
      ...within,
      ...(areaReading ?? "").split(" ").flatMap((part) => writtenAs([part])),
    ]),
    lines([
      ...before.flatMap((start) => [`${start}${name}`, `${start}${written}`]),
      written,
    ]),
  ].map(toLocationText);
  const texts = [kind ?? "", label, parts.join(""), ...searched].map(quoted);
  return `(${[number - 1, ...texts, lat, lng, radius].join(", ")})`;
}

/**
 * The SQL that replaces all locations with those of the lines of a CSV without
 * quotes, with the columns of `HEADER`. Among equal matches the first line comes
 * first.
 */
export function* locationStatements(csv: Iterable<string>): Generator<string> {
  yield* replaceStatements("locations", COLUMNS, locationRows(csv));
}

function* locationRows(csv: Iterable<string>): Generator<string> {
  for (const [number, line] of linesAfter(HEADER, csv)) {
    yield toValues(line, number);
  }
}
