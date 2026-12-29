import {
  linesAfter,
  quoted,
  replaceStatements,
} from "@repo/core/adapters/d1/loadStatements";
import { addressKey, prefectureOf } from "@repo/core/adapters/d1/placeText";
import { Address } from "@repo/core/domain/store/valueObject";

const HEADER = "address,lat,lng";
const COLUMNS = ["id", "address", "address_key", "lat", "lng"];

function toValues(line: string, number: number): string {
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
    throw new Error(`Line ${number} is not an address: ${line}`);
  }
  const texts = [address, addressKey(address)];
  return `(${[number - 1, ...texts.map(quoted), latitude, longitude].join(", ")})`;
}

/**
 * The SQL that replaces all addresses with those of the lines of a CSV
 * without quotes, `address,lat,lng`. An address is a block or a part of one, and starts with
 * the prefecture. A block stands for the addresses in it that are not there.
 */
export function* addressStatements(csv: Iterable<string>): Generator<string> {
  yield* replaceStatements("addresses", COLUMNS, addressRows(csv));
}

function* addressRows(csv: Iterable<string>): Generator<string> {
  for (const [number, line] of linesAfter(HEADER, csv)) {
    yield toValues(line, number);
  }
}
