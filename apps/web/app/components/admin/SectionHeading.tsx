import type { ReactNode } from "react";

export function SectionHeading({
  title,
  children,
}: {
  /** In English, as the headings of the design. */
  title: string;
  /** At the other end of the line. */
  children?: ReactNode;
}) {
  return (
    <div className="flex h-[27px] items-center justify-between gap-2">
      <h2
        lang="en"
        className="font-latin text-section font-medium tracking-latin"
      >
        {title}
      </h2>
      {children}
    </div>
  );
}

export function SectionCount({ children }: { children: string }) {
  return <span className="text-meta font-normal text-muted">{children}</span>;
}
