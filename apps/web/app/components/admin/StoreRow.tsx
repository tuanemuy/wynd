import type { StoreSummary } from "@repo/core/application/store/adminStoreView";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CATEGORY_DISPLAY } from "@/components/store/category";
import type { Icon } from "@/components/ui/icons";
import {
  OptionRowContent,
  optionRowClass,
  RowTile,
} from "@/components/ui/OptionRow";
import { nameOf } from "./display";

/** Leads to the review of a store. */
export function StoreRow({
  store,
  caption,
  icon,
}: {
  store: StoreSummary;
  caption: string;
  /** Stands in for the icon of a store that has none. */
  icon?: ReactNode;
}) {
  const { id, iconUrl, category } = store;
  const CategoryIcon: Icon = CATEGORY_DISPLAY[category].icon;
  return (
    <Link
      to="/admin/stores/$storeId"
      params={{ storeId: id }}
      className={optionRowClass("action")}
    >
      <OptionRowContent
        leading={
          <RowTile>
            {iconUrl === null ? (
              (icon ?? <CategoryIcon size={20} />)
            ) : (
              <img src={iconUrl} alt="" className="size-full object-cover" />
            )}
          </RowTile>
        }
        title={nameOf(store)}
        caption={caption}
      />
    </Link>
  );
}
