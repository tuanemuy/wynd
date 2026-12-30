import type { Category } from "@repo/core/domain/store/valueObject";

/**
 * The kinds of places of Overture Maps (`taxonomy`) that fit a category of
 * ours, each with the kinds below it.
 */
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
    "food_and_drink",
    "casual_eatery",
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
    "non_alcoholic_beverage_venue",
    "bubble_tea_shop",
    "bagel_shop",
    "internet_cafe",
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
    "alcoholic_beverage_venue",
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
    "specialty_store",
    "food_and_beverage_store",
    "fashion_and_apparel_store",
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
    "personal_or_beauty_service",
    "spa",
    "massage_therapy",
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
    "arts_and_entertainment",
    "movie_theater",
    "performing_arts_venue",
    "escape_room",
    "public_bath_house",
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
    "lodging",
  ],
};

const CATEGORIES_BY_TYPE = new Map(
  Object.entries(TYPES).flatMap(([category, types]) =>
    types.map((type) => [type, category as Category] as const),
  ),
);

function categoryOfKind(kind: string): Category | null {
  const known = CATEGORIES_BY_TYPE.get(kind);
  if (known) return known;
  if (kind.endsWith("_restaurant")) return "food";
  if (kind.endsWith("_museum")) return "experience";
  return null;
}

/**
 * Takes a kind with the ones above it, as in "food_and_drink/restaurant". The
 * most exact one that fits a category decides. `null` when none does.
 */
export function categoryOf(type: string | null): Category | null {
  const kinds = type?.split("/").reverse() ?? [];
  for (const kind of kinds) {
    const category = categoryOfKind(kind);
    if (category) return category;
  }
  return null;
}
