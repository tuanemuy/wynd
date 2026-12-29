import { ChevronIcon, type Icon } from "@/components/ui/icons";

/** One of several places to go to. */
export function OptionRow({
  icon: RowIcon,
  title,
  caption,
  onSelect,
}: {
  icon: Icon;
  title: string;
  caption: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex min-h-[68px] w-full items-center gap-3.5 rounded-control bg-surface py-2.5 pr-[19px] pl-[13px] text-left hover:bg-pale active:opacity-70"
    >
      <span className="flex size-[42px] shrink-0 items-center justify-center rounded-12 bg-canvas">
        <RowIcon size={20} />
      </span>
      <span className="min-w-0 grow">
        <span className="line-clamp-2 text-body-strong [overflow-wrap:anywhere]">
          {title}
        </span>
        <span className="mt-[8.43px] block truncate text-caption text-muted">
          {caption}
        </span>
      </span>
      <ChevronIcon className="text-muted" />
    </button>
  );
}
