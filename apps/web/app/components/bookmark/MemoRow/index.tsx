"use client";

/** The memo of a save, which opens the place to write it. */
export function MemoRow({
  memo,
  name,
  onSelect,
}: {
  memo: string | null;
  /** Of the store. */
  name: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={
        memo === null ? `${name}のメモを書く` : `${name}のメモを編集: ${memo}`
      }
      onClick={onSelect}
      className="group relative flex w-full text-left text-control before:absolute before:inset-x-0 before:-inset-y-[8.5px] active:opacity-70"
    >
      <span className="relative flex min-h-[27px] grow items-center justify-between gap-2 rounded-8 bg-pale px-2 py-1 group-hover:bg-canvas">
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {memo ?? "メモを書く"}
        </span>
        <span className="shrink-0">{memo === null ? "追加" : "編集"}</span>
      </span>
    </button>
  );
}
