import {
  linesAfter,
  quoted,
  replaceStatements,
} from "@repo/core/adapters/d1/loadStatements";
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

/**
 * The names of an area from the largest on, all of them and without the
 * district, which addresses often leave out.
 */
function areasOf(parts: readonly string[]): string[] {
  const full = parts.join("");
  const short = parts.filter((part) => !isDistrict(part)).join("");
  return [...new Set([full, short])];
}

/**
 * A location in each area, whose last letter may be left out: 高崎市本町 is
 * 高崎本町 as well.
 */
const addressesOf = (areas: readonly string[], label: string) =>
  areas.flatMap((area) => [`${area}${label}`, `${area.slice(0, -1)}${label}`]);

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
  const areas = areasOf(parts);
  const searched = [
    label,
    reading ?? "",
    areas.join("\n"),
    addressesOf(areas, label).join("\n"),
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
