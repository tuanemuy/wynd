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
  /** In the words of Overture Maps. */
  type: z.string().min(1).nullable(),
  links: z.array(z.string()),
});

// A statement of D1 holds up to 100 kB.
const MAX_STATEMENT_BYTES = 90_000;

const quoted = (text: string) => `'${text.replaceAll("'", "''")}'`;

function toValues(line: string, index: number): string {
  let data: unknown;
  try {
    data = JSON.parse(line);
  } catch {}
  const parsed = placeSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`Line ${index + 1} is not a place: ${line}`);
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
export function placeStatements(lines: string): string[] {
  const statements = ["DELETE FROM places"];
  let rows: string[] = [];
  let bytes = 0;
  const flush = () => {
    if (rows.length === 0) return;
    statements.push(
      `INSERT INTO places (id, name, name_key, address, address_key, lat, lng, type, links) VALUES\n${rows.join(",\n")}`,
    );
    rows = [];
    bytes = 0;
  };
  for (const [index, line] of lines.trim().split(/\r?\n/).entries()) {
    if (line.trim() === "") continue;
    const values = toValues(line, index);
    const size = new TextEncoder().encode(values).length;
    if (bytes + size > MAX_STATEMENT_BYTES) flush();
    rows.push(values);
    bytes += size;
  }
  flush();
  return statements;
}
