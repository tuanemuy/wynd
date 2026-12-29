import type { ReactNode } from "react";

/** Says in place of the content that there is none, and what to do next. */
export function ResultCard({
  title,
  children,
  action,
  role,
  gap = "large",
}: {
  /** In English, as the headings of the design. */
  title: string;
  children: ReactNode;
  action?: ReactNode;
  role?: "alert" | "status";
  /** Between the text and the action. */
  gap?: "small" | "large";
}) {
  return (
    <section
      role={role}
      className={`rounded-20 bg-surface px-[19px] pt-[18px] shadow-raised ${gap === "small" ? "pb-[18px]" : "pb-[23px]"}`}
    >
      <h2
        lang="en"
        className="font-latin text-section font-medium tracking-latin text-selected"
      >
        {title}
      </h2>
      <p className="mt-3 text-meta font-normal text-muted">{children}</p>
      {action ? (
        <div
          className={`-mx-px ${gap === "small" ? "mt-[16.6px]" : "mt-[39.6px] *:min-h-14"}`}
        >
          {action}
        </div>
      ) : null}
    </section>
  );
}
