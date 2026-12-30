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
  ["food_and_drink/casual_eatery/cafe/animal_cafe/cat_cafe", "cafe"],
  ["food_and_drink/restaurant/salad_bar", "food"],
  ["food_and_drink/alcoholic_beverage_venue/bar/sports_bar", "bar"],
  ["shopping/discount_store", "shopping"],
  ["lifestyle_services/personal_or_beauty_service/tanning_salon", "beauty"],
  ["lifestyle_services/wellness_service/public_bath_house/onsen", "experience"],
  ["arts_and_entertainment/gaming_venue/arcade", "experience"],
  ["lodging/hotel/motel", "stay"],
  ["lifestyle_services/animal_or_pet_service", null],
  ["city_hall", null],
  [null, null],
])("puts %s under %s", (type, category) => {
  expect(categoryOf(type)).toBe(category);
});
