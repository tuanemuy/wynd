import type { Category } from "@repo/core/domain/store/valueObject";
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
  food: { label: "ごはん", icon: FoodIcon },
  cafe: { label: "カフェ・スイーツ", icon: CafeIcon },
  bar: { label: "お酒", icon: BarIcon },
  shopping: { label: "買い物", icon: ShoppingIcon },
  beauty: { label: "美容", icon: BeautyIcon },
  experience: { label: "体験・アート", icon: ExperienceIcon },
  stay: { label: "泊まる", icon: StayIcon },
  other: { label: "その他", icon: ShopIcon },
};

export const isCategory = (value: string): value is Category =>
  Object.hasOwn(CATEGORY_DISPLAY, value);
