export const TESTCASE_ID = /\bTC(?:-[A-Za-z]+)+-\d+\b/g;

/** The ids of the table rows in a Markdown file. */
export function specIds(markdown: string): string[] {
  return [...markdown.matchAll(/^\|\s*(TC-[^|\s]+)\s*\|/gm)].map(
    ([, id]) => id as string,
  );
}

type Token = Readonly<{ kind: "name" | "string" | "mark"; text: string }>;

const TOKEN = new RegExp(
  [
    /(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)/,
    /(?<string>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)/,
    /(?<regex>(?<=[(,=:[!&|?{};]\s*)\/(?![/*])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/[a-z]*)/,
    /(?<name>[\p{ID_Start}$_][\p{ID_Continue}$]*)/u,
    /(?<mark>[^\s])/,
  ]
    .map(({ source }) => source)
    .join("|"),
  "gu",
);

function tokenize(source: string): Token[] {
  return [...source.matchAll(TOKEN)].flatMap(({ groups }): Token[] => {
    if (groups?.string) return [{ kind: "string", text: groups.string }];
    if (groups?.name) return [{ kind: "name", text: groups.name }];
    return groups?.mark ? [{ kind: "mark", text: groups.mark }] : [];
  });
}

const NOT_RUN = new Set(["skip", "todo", "fixme", "skipIf", "runIf", "fails"]);

/** The index after the bracket that closes the one at `start`. */
function skipBrackets(tokens: readonly Token[], start: number): number {
  let depth = 0;
  for (let i = start; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token?.kind !== "mark") continue;
    if ("([{".includes(token.text)) depth += 1;
    if (")]}".includes(token.text)) depth -= 1;
    if (depth === 0) return i + 1;
  }
  return tokens.length;
}

const idsIn = (tokens: readonly Token[]) =>
  tokens.flatMap(({ kind, text }) =>
    kind === "string" ? (text.match(TESTCASE_ID) ?? []) : [],
  );

/**
 * The ids in the names of the tests of a source file, once per test. A name of
 * `it.each` may take the id from the table. Tests that do not run, such as
 * `it.skip`, do not count.
 */
export function testIds(source: string): string[] {
  const tokens = tokenize(source);
  const at = (i: number) => tokens[i]?.text;
  const ids: string[] = [];

  let i = 0;
  while (i < tokens.length) {
    const name = at(i);
    const isTest = name === "it" || name === "test";
    if (
      tokens[i]?.kind !== "name" ||
      !(isTest || name === "describe") ||
      at(i - 1) === "."
    ) {
      i += 1;
      continue;
    }
    i += 1;
    const modifiers: string[] = [];
    while (at(i) === ".") {
      modifiers.push(at(i + 1) ?? "");
      i += 2;
    }
    const runs = !modifiers.some((modifier) => NOT_RUN.has(modifier));
    // `test.describe` of Playwright is a group, like `describe`.
    const isGroup = !isTest || modifiers.includes("describe");
    const found: string[] = [];
    if (modifiers.includes("each") || modifiers.includes("for")) {
      const end = at(i) === "(" ? skipBrackets(tokens, i) : i + 1;
      if (!isGroup) found.push(...idsIn(tokens.slice(i, end)));
      i = end;
    } else if (modifiers.includes("skipIf") || modifiers.includes("runIf")) {
      i = skipBrackets(tokens, i);
    }
    if (at(i) !== "(") continue;
    if (!runs) {
      i = skipBrackets(tokens, i);
      continue;
    }
    if (!isGroup) found.push(...idsIn(tokens.slice(i + 1, i + 2)));
    ids.push(...new Set(found));
    i += 1;
  }
  return ids;
}

export type Report = Readonly<{
  /** How many ids of the spec have a test. */
  covered: number;
  total: number;
  /** In the spec, without a test. */
  missing: readonly string[];
  /** In the names of several tests, or in several rows of the spec. */
  duplicate: readonly string[];
  /** In a test, but not in the spec. */
  unknown: readonly string[];
}>;

const repeated = (ids: readonly string[]) => [
  ...new Set(ids.filter((id, i) => ids.indexOf(id) !== i)),
];

/** `prefixes` narrows the ids of the spec that need a test. */
export function compare(
  spec: readonly string[],
  tests: readonly string[],
  prefixes: readonly string[] = [],
): Report {
  const wanted = [...new Set(spec)].filter(
    (id) =>
      prefixes.length === 0 ||
      prefixes.some((prefix) => id === prefix || id.startsWith(`${prefix}-`)),
  );
  const missing = wanted.filter((id) => !tests.includes(id));
  return {
    covered: wanted.length - missing.length,
    total: wanted.length,
    missing,
    duplicate: [...new Set([...repeated(spec), ...repeated(tests)])],
    unknown: [...new Set(tests)].filter((id) => !spec.includes(id)),
  };
}
