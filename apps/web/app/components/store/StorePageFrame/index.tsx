"use client";

import type { ReactNode } from "react";
import { BackButton } from "@/components/ui/BackButton";
import { Screen } from "@/components/ui/Screen";

/** What every state of the page of a store has around it. */
export function StorePageFrame({
  actions,
  children,
}: {
  /** Only a store that is shown has some. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Screen current="explore">
      <div
        className={`-mx-1.5 flex items-center justify-between ${actions ? "mb-2.5" : "mb-5"}`}
      >
        <BackButton to="/" label="周辺へ" />
        {actions}
      </div>
      {children}
    </Screen>
  );
}
