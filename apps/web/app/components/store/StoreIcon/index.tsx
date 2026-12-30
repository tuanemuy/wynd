import type { Category } from "@repo/core/domain/store/valueObject";
import { CATEGORY_DISPLAY } from "@/components/store/category";

const SIZES = {
  small: { box: "size-[38px] rounded-12 bg-surface", icon: 20 },
  large: { box: "size-20 rounded-12 bg-pale", icon: 24 },
  wide: { box: "size-[60px] rounded-card bg-pale", icon: 27.69 },
  medium: { box: "size-[52px] rounded-16 bg-pale", icon: 24 },
} as const;

/** The icon of the store, or the one of its category while it has none. */
export function StoreIcon({
  category,
  iconUrl,
  size = "medium",
  className = "",
}: {
  category: Category;
  iconUrl: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const { box, icon } = SIZES[size];
  const CategoryIcon = CATEGORY_DISPLAY[category].icon;
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden ${box} ${className}`}
    >
      {iconUrl === null ? (
        <CategoryIcon size={icon} />
      ) : (
        <img src={iconUrl} alt="" className="size-full object-cover" />
      )}
    </span>
  );
}
