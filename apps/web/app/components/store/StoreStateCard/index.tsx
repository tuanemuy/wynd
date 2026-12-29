import type { ComponentProps, ReactNode } from "react";
import { StoreThumbnail } from "@/components/store/StoreThumbnail";

const DOTS = { done: "bg-done", new: "bg-new", muted: "bg-muted" } as const;
export type StateTone = keyof typeof DOTS;

/** A store with its state, at the top of the work on it. */
export function StoreStateCard({
  thumbnail,
  label,
  tone,
  name,
  detail,
}: {
  thumbnail: ComponentProps<typeof StoreThumbnail>;
  label: string;
  /** Of the dot at the label. `null` for a small label without one. */
  tone: StateTone | null;
  /** Left out where the screen has it as its title. */
  name?: string;
  detail: ReactNode;
}) {
  return (
    <div className="flex min-h-[104px] items-center gap-3 rounded-16 bg-surface p-3">
      <StoreThumbnail {...thumbnail} />
      <div className="min-w-0 [overflow-wrap:anywhere]">
        {tone === null ? (
          <p className="text-caption text-muted">{label}</p>
        ) : (
          <p
            // Tells what became of the store after a change.
            aria-live="polite"
            className="flex items-center gap-1.5 text-control [word-spacing:2.5px]"
          >
            <span className={`size-2 shrink-0 rounded-999 ${DOTS[tone]}`} />
            {label}
          </p>
        )}
        {name === undefined ? null : (
          <p className="mt-1 line-clamp-2 text-section">{name}</p>
        )}
        <p
          className={`${name === undefined ? "mt-2" : "mt-1"} text-control text-muted [word-spacing:2.5px]`}
        >
          {detail}
        </p>
      </div>
    </div>
  );
}
