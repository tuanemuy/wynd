import type { ReactNode } from "react";
import { ChevronIcon, type Icon } from "@/components/ui/icons";

/** In the design, a large icon stands a little off the center of its tile. */
const LOW_ICON = "translate-[3.53px]";

const LOOKS = {
  /** In a list of places. */
  place: {
    row: "min-h-[68px] py-2.5",
    iconSize: 20,
    iconClass: "",
  },
  /** Among the actions of a screen, with a caption or without. */
  action: {
    row: "min-h-[70px] py-2.5",
    iconSize: 24.53,
    iconClass: LOW_ICON,
  },
  short: {
    row: "min-h-[58px] py-2",
    iconSize: 24.53,
    iconClass: LOW_ICON,
  },
} as const;
type Look = keyof typeof LOOKS;

const TILE_ICON = { small: 20, round: 19.62 } as const;

/** The look of a row, for a `<button>` or a link around `OptionRowContent`. */
export const optionRowClass = (look: Look) =>
  `flex w-full items-center gap-3.5 rounded-control bg-surface pr-[19px] pl-[13px] text-left hover:bg-pale active:opacity-70 ${LOOKS[look].row}`;

/** Holds the icon or the picture at the start of a row. */
export function RowTile({
  plain = false,
  round = false,
  children,
}: {
  /** For what has a background of its own. */
  plain?: boolean;
  round?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={`flex size-[42px] shrink-0 items-center justify-center overflow-hidden ${round ? "rounded-999" : "rounded-12"} ${plain ? "" : "bg-canvas"}`}
    >
      {children}
    </span>
  );
}

export function OptionRowContent({
  leading,
  title,
  caption,
  dense = false,
}: {
  /** A `RowTile`. */
  leading: ReactNode;
  title: string;
  caption?: string | undefined;
  /** Brings the caption close to the title. */
  dense?: boolean;
}) {
  return (
    <>
      {leading}
      <span className="min-w-0 grow">
        <span className="line-clamp-2 text-body-strong [overflow-wrap:anywhere]">
          {title}
        </span>
        {caption === undefined ? null : (
          <span
            className={`block truncate text-caption text-muted ${dense ? "" : "mt-[8.43px]"}`}
          >
            {caption}
          </span>
        )}
      </span>
      <ChevronIcon className="text-muted" />
    </>
  );
}

/** One of several places to go to. */
export function OptionRow({
  icon: RowIcon,
  onSelect,
  look = "place",
  tile = "icon",
  ...content
}: {
  icon: Icon;
  title: string;
  caption?: string;
  onSelect: () => void;
  look?: Look;
  /** Some icons are small in every look. */
  tile?: "icon" | keyof typeof TILE_ICON;
}) {
  const { iconSize, iconClass } =
    tile === "icon"
      ? LOOKS[look]
      : { iconSize: TILE_ICON[tile], iconClass: "" };
  return (
    <button type="button" onClick={onSelect} className={optionRowClass(look)}>
      <OptionRowContent
        {...content}
        leading={
          <RowTile round={tile === "round"}>
            <RowIcon size={iconSize} className={iconClass} />
          </RowTile>
        }
      />
    </button>
  );
}
