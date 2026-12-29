"use client";

import type { ReactNode } from "react";
import { BackButton } from "@/components/ui/BackButton";
import { Screen } from "@/components/ui/Screen";

/** What every state of the page of a store has around it. */
export function StorePageFrame({
  actions,
  children,
}: {
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Screen current="explore">
      <div className="-mx-1.5 mb-2.5 flex items-center justify-between">
        <BackButton to="/" label="周辺へ" />
        {actions}
      </div>
      {children}
    </Screen>
  );
}
