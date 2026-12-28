import { toSearchText } from "@repo/core/lib/searchText";

const HEADER = "kind,label,reading,lat,lng";
// A statement of D1 holds up to 100 kB.
const ROWS_PER_STATEMENT = 200;

const quoted = (text: string) => `'${text.replaceAll("'", "''")}'`;

function toValues(line: string, id: number): string {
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
    throw new Error(`Line ${id + 1} is not a location: ${line}`);
  }
  const texts = [kind, label, toSearchText(label), toSearchText(reading)];
  return `(${[id, ...texts.map(quoted), latitude, longitude].join(", ")})`;
}

/**
 * The SQL that replaces all locations with those of a CSV without quotes,
 * `kind,label,reading,lat,lng`. Among equal matches the first line comes first.
 */
export function locationStatements(csv: string): string[] {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (header !== HEADER) throw new Error(`The first line must be ${HEADER}`);
  const values = lines.map((line, i) => toValues(line, i + 1));
  const statements = ["DELETE FROM locations"];
  for (let i = 0; i < values.length; i += ROWS_PER_STATEMENT) {
    const rows = values.slice(i, i + ROWS_PER_STATEMENT).join(",\n");
    statements.push(
      `INSERT INTO locations (id, kind, label, search_label, search_reading, lat, lng) VALUES\n${rows}`,
    );
  }
  return statements;
}
