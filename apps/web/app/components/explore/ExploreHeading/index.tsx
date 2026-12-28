import type { ReactNode } from "react";

/** What the list shows, beside the switch of the view. */
export function ExploreHeading({
  text,
  controls,
}: {
  text: string;
  controls: ReactNode;
}) {
  return (
    <div className="mt-[17px] mb-3 flex items-center justify-between gap-3">
      <p className="min-w-0 truncate text-meta font-normal text-muted [word-spacing:2.5px]">
        {text}
      </p>
      {controls}
    </div>
  );
}
