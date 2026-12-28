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
      className="flex min-h-[68px] w-full items-center gap-3.5 rounded-20 bg-surface py-2.5 pr-5 pl-[13px] text-left hover:bg-pale active:opacity-70"
    >
      <span className="flex size-[42px] shrink-0 items-center justify-center rounded-12 bg-canvas">
        <RowIcon size={20} />
      </span>
      <span className="min-w-0 grow">
        <span className="line-clamp-2 [overflow-wrap:anywhere]">{title}</span>
        <span className="mt-1 block truncate text-caption font-normal text-muted">
          {caption}
        </span>
      </span>
      <ChevronIcon className="text-muted" />
    </button>
  );
}
