import { expect, it } from "vitest";
import { categoryOf } from "../placeCategory";

it.each([
  ["coffee_shop", "cafe"],
  ["izakaya", "bar"],
  ["japanese_restaurant", "food"],
  ["bookstore", "shopping"],
  ["hair_salon", "beauty"],
  ["history_museum", "experience"],
  ["ryokan", "stay"],
  ["city_hall", null],
  [null, null],
])("puts %s under %s", (type, category) => {
  expect(categoryOf(type)).toBe(category);
});
