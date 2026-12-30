import type { ComponentProps, ReactNode } from "react";
import { BackButton } from "@/components/ui/BackButton";

/** The top of a screen that is opened from another: the way back, and the title. */
export function BackBar({
  to,
  label,
  children,
}: Pick<ComponentProps<typeof BackButton>, "to" | "label"> & {
  children: ReactNode;
}) {
  return (
    <div className="-ml-[5.3px] flex h-[43px] items-center gap-[9.8px]">
      <BackButton to={to} label={label} />
      {children}
    </div>
  );
}
