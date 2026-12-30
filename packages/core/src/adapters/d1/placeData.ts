import {
  linesAfter,
  quoted,
  replaceStatements,
} from "@repo/core/adapters/d1/loadStatements";
import { addressKey, nameKey } from "@repo/core/adapters/d1/placeText";
import { Address, StoreName } from "@repo/core/domain/store/valueObject";
import { z } from "zod";

const isWhole = (
  parsed: Readonly<{ ok: boolean; value?: string | null }>,
  text: string,
) => parsed.value === text;

const placeSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().refine((name) => isWhole(StoreName.parse(name), name)),
  address: z
    .string()
    .refine((address) => isWhole(Address.parse(address), address)),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  /** In the words of Overture Maps, from the general to the exact. */
  type: z.string().min(1).nullable(),
  links: z.array(z.string()),
});

const COLUMNS = [
  "id",
  "name",
  "name_key",
  "address",
  "address_key",
  "lat",
  "lng",
  "type",
  "links",
];

function toValues(line: string, number: number): string {
  let data: unknown;
  try {
    data = JSON.parse(line);
  } catch {}
  const parsed = placeSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`Line ${number} is not a place: ${line}`);
  }
  const { id, name, address, lat, lng, type, links } = parsed.data;
  const texts = [id, name, nameKey(name), address, addressKey(address)];
  return `(${[
    ...texts.map(quoted),
    lat,
    lng,
    type === null ? "NULL" : quoted(type),
    quoted(JSON.stringify(links)),
  ].join(", ")})`;
}

/** The SQL that replaces all places with those of the lines, a JSON object each. */
export function* placeStatements(lines: Iterable<string>): Generator<string> {
  yield* replaceStatements("places", COLUMNS, placeRows(lines));
}

function* placeRows(lines: Iterable<string>): Generator<string> {
  for (const [number, line] of linesAfter(null, lines)) {
    yield toValues(line, number);
  }
}
