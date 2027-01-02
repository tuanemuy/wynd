import {
  linesAfter,
  quoted,
  replaceStatements,
} from "@repo/core/adapters/d1/loadStatements";
import { toLocationText } from "@repo/core/adapters/d1/locationText";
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
  "search_area_reading",
  "lat",
  "lng",
  "radius_meters",
];

const isDistrict = (part: string) => part.endsWith("郡");

const withoutDistrict = (parts: readonly string[]) =>
  parts.filter((part) => !isDistrict(part));
const unique = (texts: readonly string[]) => [...new Set(texts)];

/**
 * The parts of an area, with and without the district, which addresses often
 * leave out. For a station the prefecture is enough.
 */
function areasOf(
  kind: string,
  parts: readonly string[],
): (readonly string[])[] {
  const areas =
    kind === "station"
      ? parts.map((_, last) => parts.slice(0, last + 1))
      : [parts];
  return [...areas, ...areas.map(withoutDistrict)];
}

/**
 * 群馬県高崎市 is 群馬高崎市, 群馬県高崎 and 群馬高崎 as well. A district keeps what
 * it ends with.
 */
const writtenAs = (parts: readonly string[]): string[] =>
  parts.reduce(
    (starts, part) => {
      const short = isDistrict(part) ? [] : [part.slice(0, -1)];
      return starts.flatMap((start) =>
        [part, ...short].map((each) => `${start}${each}`),
      );
    },
    [""],
  );

/** The names as an address leads to them from each part of an area on. */
const addressesOf = (
  areas: readonly (readonly string[])[],
  names: readonly string[],
) =>
  areas
    .flatMap((parts) => parts.map((_, start) => parts.slice(start)))
    .flatMap(writtenAs)
    .flatMap((area) => names.map((name) => `${area}${name}`));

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
  const written = toLocationText(label);
  // 字 is a part of other names as well, so it only goes from the start.
  const name = written.replace(/^字/, "");
  const searched = [
    name,
    reading ?? "",
    unique([parts, withoutDistrict(parts)].flatMap(writtenAs)).join("\n"),
    // Each after a line break, which tells where one starts.
    unique([
      ...addressesOf(areasOf(kind ?? "", parts), unique([name, written])),
      ...(written === name ? [] : [written]),
    ])
      .map((address) => `\n${address}`)
      .join(""),
    areaReading ?? "",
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
