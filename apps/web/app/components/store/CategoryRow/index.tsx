import type { Category } from "@repo/core/domain/store/valueObject";
import { CATEGORY_DISPLAY, isCategory } from "@/components/store/category";
import { CheckIcon } from "@/components/ui/icons";

export const DISPLAYED_CATEGORIES =
  Object.keys(CATEGORY_DISPLAY).filter(isCategory);

/** A category to choose, in a list of all of them. */
export function CategoryRow({
  category,
  type,
  name,
  checked,
  onChange,
}: {
  category: Category;
  type: "checkbox" | "radio";
  /** Joins the radio buttons of a list. */
  name?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { label, icon: CategoryIcon } = CATEGORY_DISPLAY[category];
  return (
    <label className="flex h-[54px] cursor-pointer items-center gap-3 rounded-20 pr-4 pl-3 hover:bg-pale has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-dock">
      <span className="flex size-[38px] shrink-0 items-center justify-center rounded-12 bg-pale">
        <CategoryIcon size={20} />
      </span>
      <span
        className={`flex h-full grow items-center justify-between text-body-strong ${category === DISPLAYED_CATEGORIES.at(-1) ? "" : "border-b border-line"}`}
      >
        {label}
        <span className="relative flex size-[22px] items-center justify-center">
          <input
            type={type}
            name={name}
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
            className={`peer absolute inset-0 cursor-pointer appearance-none border-field border-muted outline-none ${type === "radio" ? "rounded-999 checked:border-6 checked:border-ink" : "rounded-[6px] checked:border-done checked:bg-done"}`}
          />
          {type === "radio" ? null : (
            <CheckIcon
              size={17.17}
              className="pointer-events-none relative hidden peer-checked:block"
            />
          )}
        </span>
      </span>
    </label>
  );
}
