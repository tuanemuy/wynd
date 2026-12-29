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

/** One of several places to go to. */
export function OptionRow({
  icon: RowIcon,
  title,
  caption,
  onSelect,
  look = "place",
}: {
  icon: Icon;
  title: string;
  caption?: string;
  onSelect: () => void;
  look?: keyof typeof LOOKS;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-center gap-3.5 rounded-control bg-surface pr-[19px] pl-[13px] text-left hover:bg-pale active:opacity-70 ${LOOKS[look].row}`}
    >
      <span className="flex size-[42px] shrink-0 items-center justify-center rounded-12 bg-canvas">
        <RowIcon
          size={LOOKS[look].iconSize}
          className={LOOKS[look].iconClass}
        />
      </span>
      <span className="min-w-0 grow">
        <span className="line-clamp-2 text-body-strong [overflow-wrap:anywhere]">
          {title}
        </span>
        {caption === undefined ? null : (
          <span className="mt-[8.43px] block truncate text-caption text-muted">
            {caption}
          </span>
        )}
      </span>
      <ChevronIcon className="text-muted" />
    </button>
  );
}
