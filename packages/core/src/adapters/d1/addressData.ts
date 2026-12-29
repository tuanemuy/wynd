import { addressKey, prefectureOf } from "@repo/core/adapters/d1/placeText";
import { Address } from "@repo/core/domain/store/valueObject";

const HEADER = "address,lat,lng";
// A statement of D1 holds up to 100 kB.
const ROWS_PER_STATEMENT = 200;

const quoted = (text: string) => `'${text.replaceAll("'", "''")}'`;

function toValues(line: string, id: number): string {
  const [address = "", lat, lng, ...rest] = line.split(",");
  const [latitude, longitude] = [
    Number(lat || Number.NaN),
    Number(lng || Number.NaN),
  ];
  const parsed = Address.parse(address);
  if (
    !(parsed.ok && parsed.value === address) ||
    prefectureOf(address) === null ||
    !/\d$/.test(addressKey(address)) ||
    !(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) ||
    rest.length > 0
  ) {
    throw new Error(`Line ${id + 1} is not an address: ${line}`);
  }
  return `(${id}, ${quoted(address)}, ${quoted(addressKey(address))}, ${latitude}, ${longitude})`;
}

/**
 * The SQL that replaces all addresses with those of a CSV without quotes,
 * `address,lat,lng`. An address is a block or a part of one, and starts with
 * the prefecture. A block stands for the addresses in it that are not there.
 */
export function addressStatements(csv: string): string[] {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (header !== HEADER) throw new Error(`The first line must be ${HEADER}`);
  const values = lines.map((line, i) => toValues(line, i + 1));
  const statements = ["DELETE FROM addresses"];
  for (let i = 0; i < values.length; i += ROWS_PER_STATEMENT) {
    statements.push(
      `INSERT INTO addresses (id, address, address_key, lat, lng) VALUES\n${values.slice(i, i + ROWS_PER_STATEMENT).join(",\n")}`,
    );
  }
  return statements;
}
