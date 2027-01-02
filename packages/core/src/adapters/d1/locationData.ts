import {
  linesAfter,
  quoted,
  replaceStatements,
} from "@repo/core/adapters/d1/loadStatements";
import { withoutSection } from "@repo/core/adapters/d1/placeText";
import { LOCATION_KINDS } from "@repo/core/domain/store/ports/placeDirectory";
import { toSearchText } from "@repo/core/lib/searchText";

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
 * The parts of an area, all of them and without those that addresses leave out:
 * the district, and the town that tells two stations of one name apart.
 */
function areasOf(
  kind: string,
  parts: readonly string[],
): (readonly string[])[] {
  const hasTown = kind === "station" && withoutDistrict(parts).length > 2;
  const areas = hasTown ? [parts, parts.slice(0, -1)] : [parts];
  return [...areas, ...areas.map(withoutDistrict)];
}

/**
 * The names as an address leads to them from each part of an area on. Its last
 * letter may be left out: 高崎市本町 is 高崎本町 as well.
 */
const addressesOf = (
  areas: readonly (readonly string[])[],
  names: readonly string[],
) =>
  areas
    .flatMap((parts) => parts.map((_, start) => parts.slice(start).join("")))
    .flatMap((area) => [area, area.slice(0, -1)])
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
  const areas = areasOf(kind ?? "", parts);
  const written = withoutSection(label);
  // 字 is a part of other names as well, so it only goes from the start.
  const name = written.replace(/^字(?=.)/, "");
  const searched = [
    name,
    reading ?? "",
    unique(areas.map((each) => each.join(""))).join("\n"),
    // Each after a line break, which tells where one starts.
    unique([
      ...addressesOf(areas, unique([name, written])),
      ...(written === name ? [] : [written]),
    ])
      .map((address) => `\n${address}`)
      .join(""),
    areaReading ?? "",
  ].map(toSearchText);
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
