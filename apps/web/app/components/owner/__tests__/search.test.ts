import { expect, it } from "vitest";
import { validateOwnerSearch } from "../search";

it.each([
  [{}, {}],
  [
    { failed: "canceled", task: "edit", store: "s" },
    { failed: "canceled", task: "edit", store: "s" },
  ],
  [{ failed: "x", task: ["edit"], store: "" }, {}],
  [{ store: 12 }, { store: "12" }],
])("reads %o as %o", (search, valid) => {
  expect(validateOwnerSearch(search)).toEqual(valid);
});
