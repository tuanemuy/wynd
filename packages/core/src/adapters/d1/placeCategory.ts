import type { Category } from "@repo/core/domain/store/valueObject";

/** The kinds of places of Overture Maps that fit a category of ours. */
const TYPES: Readonly<Record<Exclude<Category, "other">, readonly string[]>> = {
  food: [
    "restaurant",
    "diner",
    "bistro",
    "food_court",
    "food_stand",
    "food_truck",
    "noodles",
    "sushi",
    "steakhouse",
    "delicatessen",
    "sandwich_shop",
  ],
  cafe: [
    "cafe",
    "coffee_shop",
    "coffee_roastery",
    "tea_room",
    "bubble_tea",
    "bakery",
    "patisserie_cake_shop",
    "cake_shop",
    "dessert_shop",
    "ice_cream_shop",
    "chocolatier",
    "candy_store",
    "donuts",
    "japanese_confectionery_shop",
  ],
  bar: [
    "bar",
    "pub",
    "irish_pub",
    "izakaya",
    "wine_bar",
    "cocktail_bar",
    "sake_bar",
    "beer_bar",
    "beer_garden",
    "whiskey_bar",
    "lounge",
    "gastropub",
    "brewery",
    "winery",
  ],
  shopping: [
    "shopping",
    "retail",
    "bookstore",
    "used_bookstore",
    "clothing_store",
    "vintage_store",
    "used_vintage_and_consignment",
    "thrift_store",
    "shoe_store",
    "jewelry_store",
    "gift_shop",
    "flowers_and_gifts_shop",
    "florist",
    "furniture_store",
    "home_goods_store",
    "antique_store",
    "music_and_dvd_store",
    "vinyl_record_store",
    "toy_store",
    "stationery_store",
    "boutique",
    "concept_shop",
    "grocery_store",
  ],
  beauty: [
    "beauty_salon",
    "hair_salon",
    "barber",
    "nail_salon",
    "spas",
    "day_spa",
    "massage",
    "eyelash_service",
    "eyebrow_service",
    "skin_care",
  ],
  experience: [
    "museum",
    "art_museum",
    "art_gallery",
    "aquarium",
    "zoo",
    "cinema",
    "theatre",
    "music_venue",
    "workshop",
    "cooking_school",
    "pottery",
    "escape_rooms",
    "amusement_park",
    "public_bath_houses",
    "sauna",
  ],
  stay: [
    "hotel",
    "hostel",
    "ryokan",
    "inn",
    "bed_and_breakfast",
    "guest_house",
    "resort",
    "holiday_rental_home",
    "campground",
  ],
};

const CATEGORIES_BY_TYPE = new Map(
  Object.entries(TYPES).flatMap(([category, types]) =>
    types.map((type) => [type, category as Category] as const),
  ),
);

/** `null` when the kind fits no category. */
export function categoryOf(type: string | null): Category | null {
  if (type === null) return null;
  const known = CATEGORIES_BY_TYPE.get(type);
  if (known) return known;
  if (type.endsWith("_restaurant")) return "food";
  if (type.endsWith("_museum")) return "experience";
  return null;
}
