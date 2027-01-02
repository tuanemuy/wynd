import { addressParts } from "@repo/core/area";
import { toSearchText } from "@repo/core/lib/searchText";
import { type SQL, sql } from "drizzle-orm";

/** More would reach the limits of a statement, and nobody means them. */
const MAX_TERMS = 5;

/**
 * The parts of a query between spaces, in the form of `toSearchText`. The last
 * one is all that is left, so that no part of a long query is ignored.
 */
export function searchTermsOf(query: string): string[] {
  const terms = toSearchText(query).trim().split(/\s+/);
  const rest = terms.slice(MAX_TERMS - 1).join(" ");
  return [...terms.slice(0, MAX_TERMS - 1), ...(rest ? [rest] : [])];
}

/**
 * Whether an address holds a term. It does not start within the name of a
 * prefecture or a municipality: 京都 is not in 東京都.
 */
export function isInAddress(term: string, address: string): boolean {
  const parts = addressParts(toSearchText(address));
  return (
    parts.at(-1)?.includes(term) ||
    parts.some((_, start) =>
      parts.slice(start).join("").trimStart().startsWith(term),
    )
  );
}

/** A row that holds each text once, however often a statement uses it. */
export function boundTexts(texts: readonly string[]) {
  const columns = texts.map((_, i) => sql.raw(`"terms"."t${i}"`));
  const values = texts.map((text, i) => sql`${text} AS ${sql.raw(`"t${i}"`)}`);
  return {
    columns,
    row: sql`(SELECT ${sql.join(values, sql`, `)}) AS "terms"`,
  };
}

export const anyOf = (conditions: readonly SQL[]) =>
  sql`(${sql.join([...conditions], sql` OR `)})`;
