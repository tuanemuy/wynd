import { describe, expect, it } from "vitest";
import { compare, specIds, testIds } from "../testcaseIds.ts";

describe("specIds", () => {
  it("takes the first cell of each row, not other mentions", () => {
    const markdown = [
      "# TC-a-title-01",
      "| ID | 前提 |",
      "| --- | --- |",
      "| TC-store-claimStore-01 | TC-store-claimStore-09 と同じ |",
      "|TC-ports-clock-02| なし |",
    ].join("\n");
    expect(specIds(markdown)).toEqual([
      "TC-store-claimStore-01",
      "TC-ports-clock-02",
    ]);
  });
});

describe("testIds", () => {
  it.each([
    ["it", `it("TC-a-b-01 x", () => {});`],
    ["test", `test('TC-a-b-01 x', () => {});`],
    ["a template", "it(`TC-a-b-01 x`, () => {});"],
    ["a name on the next line", `it(\n  "TC-a-b-01 x",\n  () => {});`],
    ["it.concurrent", `it.concurrent("TC-a-b-01 x", () => {});`],
    [
      "it.each with the id in the name",
      `it.each([[1], [2]])("TC-a-b-01 %d", f);`,
    ],
    [
      "it.each with the id in the table",
      `it.each([["TC-a-b-01", ")"]])("%s", f);`,
    ],
    ["it.each with a template", 'it.each`a\n1`("TC-a-b-01 $a", f);'],
    ["a test after a regular expression", `x(/["']/); it("TC-a-b-01 x", f);`],
    ["a test in a group", `describe("x", () => { it("TC-a-b-01 x", f); });`],
    [
      "a test in test.describe",
      `test.describe("x", () => { test("TC-a-b-01 x", f); });`,
    ],
  ])("finds %s", (_, source) => {
    expect(testIds(source)).toEqual(["TC-a-b-01"]);
  });

  it.each([
    ["a comment", `// it("TC-a-b-01 x", f);\n/* it("TC-a-b-01 x", f); */`],
    ["it.skip", `it.skip("TC-a-b-01 x", f);`],
    ["it.todo", `it.todo("TC-a-b-01 x");`],
    ["it.skip.each", `it.skip.each([["TC-a-b-01"]])("%s", f);`],
    ["it.skipIf", `it.skipIf(isCi())("TC-a-b-01 x", f);`],
    ["a skipped group", `describe.skip("x", () => { it("TC-a-b-01 x", f); });`],
    ["the name of a group", `describe("TC-a-b-01 x", () => {});`],
    ["the body of a test", `it("x", () => { expect("TC-a-b-01").toBe(1); });`],
    ["a method", `scope.it("TC-a-b-01 x", f);`],
  ])("ignores %s", (_, source) => {
    expect(testIds(source)).toEqual([]);
  });

  it("finds every id of a name, and each of several tests", () => {
    const source = `it("TC-a-b-01 TC-a-b-02 x", f); it("TC-a-b-01 y", f);`;
    expect(testIds(source)).toEqual(["TC-a-b-01", "TC-a-b-02", "TC-a-b-01"]);
  });

  it("does not take an id for a longer one", () => {
    expect(testIds(`it("TC-a-b-010 x", f);`)).toEqual(["TC-a-b-010"]);
  });
});

describe("compare", () => {
  const spec = ["TC-a-b-01", "TC-a-b-02", "TC-a-bc-01"];

  it("finds what is missing, repeated and unknown", () => {
    expect(compare(spec, ["TC-a-b-01", "TC-a-b-01", "TC-a-b-03"])).toEqual({
      covered: 1,
      total: 3,
      missing: ["TC-a-b-02", "TC-a-bc-01"],
      duplicate: ["TC-a-b-01"],
      unknown: ["TC-a-b-03"],
    });
  });

  it("requires only the ids under a prefix", () => {
    expect(compare(spec, ["TC-a-b-01"], ["TC-a-b"])).toMatchObject({
      covered: 1,
      total: 2,
      missing: ["TC-a-b-02"],
    });
    expect(compare(spec, spec, ["TC-a-bc-01"]).total).toBe(1);
  });

  it("finds an id with two rows in the spec", () => {
    expect(compare([...spec, "TC-a-b-01"], spec).duplicate).toEqual([
      "TC-a-b-01",
    ]);
  });
});
