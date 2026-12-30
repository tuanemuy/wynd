import { and, asc, eq, gt, or } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";

type Position = Readonly<{ createdAt: Date | null; id: string }>;
type Columns = Readonly<{ createdAt: SQLiteColumn; id: SQLiteColumn }>;

function parse(cursor: string): Position & { createdAt: Date } {
  const [, time, id] = /^(\d{1,15})_(.+)$/.exec(cursor) ?? [];
  if (time === undefined || id === undefined) {
    throw new Error("The cursor is not one of a list");
  }
  return { createdAt: new Date(Number(time)), id };
}

/** The order of the lists that a cursor reads on from: oldest first, then id. */
export const oldestFirst = ({ createdAt, id }: Columns) => [
  asc(createdAt),
  asc(id),
];

/** The rows after the last one of the page that the cursor came with. */
export function after(columns: Columns, cursor: string | null) {
  if (cursor === null) return undefined;
  const { createdAt, id } = parse(cursor);
  return or(
    gt(columns.createdAt, createdAt),
    and(eq(columns.createdAt, createdAt), gt(columns.id, id)),
  );
}

/** Takes `limit + 1` rows, the last of which tells that there are more. */
export function toPage<T extends Position>(
  rows: readonly T[],
  limit: number,
): Readonly<{ rows: readonly T[]; nextCursor: string | null }> {
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    rows: page,
    nextCursor:
      rows.length > limit && last?.createdAt
        ? `${last.createdAt.getTime()}_${last.id}`
        : null,
  };
}
