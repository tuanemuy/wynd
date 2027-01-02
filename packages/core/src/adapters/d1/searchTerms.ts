import { toNameText } from "@repo/core/lib/searchText";
import { type SQL, type SQLWrapper, sql } from "drizzle-orm";

/** A column in the form of `toSearchText` in that of `toNameText`. */
export const asNameText = (column: SQLWrapper) =>
  sql`replace(${column}, 'ゖ', 'け')`;

/** More would reach the limits of a statement, and nobody means them. */
const MAX_TERMS = 5;

/**
 * The parts of a query between spaces, in the form of `toNameText`. The last
 * one is all that is left, so that no part of a long query is ignored.
 */
export function searchTermsOf(query: string): string[] {
  const terms = toNameText(query).trim().split(/\s+/);
  const rest = terms.slice(MAX_TERMS - 1).join(" ");
  return [...terms.slice(0, MAX_TERMS - 1), ...(rest ? [rest] : [])];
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
