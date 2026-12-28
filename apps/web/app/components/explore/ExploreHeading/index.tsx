import type { ReactNode } from "react";

/** What the list shows, beside the switch of the view. */
export function ExploreHeading({
  count = null,
  controls,
}: {
  /** `null` while it is not known, or when it is not all there is. */
  count?: number | null;
  controls: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <p className="text-meta font-normal text-muted [word-spacing:2.5px]">
        {count === null ? "" : `${count}件 · `}中心から近い順
      </p>
      {controls}
    </div>
  );
}
