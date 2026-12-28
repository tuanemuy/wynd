import type { ReactNode } from "react";

/** Says in place of the content that there is none, and what to do next. */
export function ResultCard({
  title,
  children,
  action,
  role,
}: {
  /** In English, as the headings of the design. */
  title: string;
  children: ReactNode;
  action?: ReactNode;
  role?: "alert" | "status";
}) {
  return (
    <section
      role={role}
      className="rounded-20 bg-surface px-[18px] pt-[18px] pb-6 shadow-raised"
    >
      <h2
        lang="en"
        className="font-latin text-section font-medium tracking-latin"
      >
        {title}
      </h2>
      <p className="mt-3 text-meta font-normal text-muted">{children}</p>
      {action ? <div className="mt-10">{action}</div> : null}
    </section>
  );
}
