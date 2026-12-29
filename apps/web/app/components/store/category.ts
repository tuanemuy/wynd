import type { Category } from "@repo/core/domain/store/valueObject";
import { CATEGORY_LOOK } from "@repo/core/look";
import {
  BarIcon,
  BeautyIcon,
  CafeIcon,
  ExperienceIcon,
  FoodIcon,
  type Icon,
  ShopIcon,
  ShoppingIcon,
  StayIcon,
} from "@/components/ui/icons";

export const CATEGORY_DISPLAY: Readonly<
  Record<Category, Readonly<{ label: string; icon: Icon }>>
> = {
  food: { label: CATEGORY_LOOK.food.label, icon: FoodIcon },
  cafe: { label: CATEGORY_LOOK.cafe.label, icon: CafeIcon },
  bar: { label: CATEGORY_LOOK.bar.label, icon: BarIcon },
  shopping: { label: CATEGORY_LOOK.shopping.label, icon: ShoppingIcon },
  beauty: { label: CATEGORY_LOOK.beauty.label, icon: BeautyIcon },
  experience: { label: CATEGORY_LOOK.experience.label, icon: ExperienceIcon },
  stay: { label: CATEGORY_LOOK.stay.label, icon: StayIcon },
  other: { label: CATEGORY_LOOK.other.label, icon: ShopIcon },
};

/** "カフェ・スイーツ · 木屋町三条", or the category alone. */
export const summaryOf = (category: Category, area: string | null): string =>
  [CATEGORY_DISPLAY[category].label, area]
    .filter((part) => part !== null)
    .join(" · ");

export const isCategory = (value: string): value is Category =>
  Object.hasOwn(CATEGORY_DISPLAY, value);
