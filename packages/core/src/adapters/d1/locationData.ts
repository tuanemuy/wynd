import {
  linesAfter,
  quoted,
  replaceStatements,
} from "@repo/core/adapters/d1/loadStatements";
import { toSearchText } from "@repo/core/lib/searchText";

const HEADER = "kind,label,reading,lat,lng";
const COLUMNS = [
  "id",
  "kind",
  "label",
  "search_label",
  "search_reading",
  "lat",
  "lng",
];

function toValues(line: string, number: number): string {
  const [kind, label, reading = "", lat, lng, ...rest] = line.split(",");
  const [latitude, longitude] = [
    Number(lat || Number.NaN),
    Number(lng || Number.NaN),
  ];
  if (
    (kind !== "area" && kind !== "station") ||
    !label?.trim() ||
    !(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) ||
    rest.length > 0
  ) {
    throw new Error(`Line ${number} is not a location: ${line}`);
  }
  const texts = [kind, label, toSearchText(label), toSearchText(reading)];
  return `(${[number - 1, ...texts.map(quoted), latitude, longitude].join(", ")})`;
}

/**
 * The SQL that replaces all locations with those of the lines of a CSV without
 * quotes, `kind,label,reading,lat,lng`. Among equal matches the first line comes first.
 */
export function* locationStatements(csv: Iterable<string>): Generator<string> {
  yield* replaceStatements("locations", COLUMNS, locationRows(csv));
}

function* locationRows(csv: Iterable<string>): Generator<string> {
  for (const [number, line] of linesAfter(HEADER, csv)) {
    yield toValues(line, number);
  }
}
