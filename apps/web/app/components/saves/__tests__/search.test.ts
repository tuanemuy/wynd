import { expect, it } from "vitest";
import { validateSavesSearch } from "../search";

it("keeps the categories and the map", () => {
  const search = { categories: "bar,cafe", view: "map" };
  expect(validateSavesSearch(search)).toEqual(search);
});

it("leaves out the list, which is the default, and what is not valid", () => {
  expect(validateSavesSearch({ view: "list" })).toEqual({});
  expect(validateSavesSearch({ categories: "x", view: 1, range: "1" })).toEqual(
    {},
  );
});
