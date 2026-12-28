"use client";

import { Link, useCanGoBack, useRouter } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { circleButtonClass } from "@/components/ui/CircleButton";
import { BackIcon } from "@/components/ui/icons";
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
        <BackButton />
        {actions}
      </div>
      {children}
    </Screen>
  );
}

/** Goes to where the user came from, or to the nearby screen from outside. */
function BackButton() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return canGoBack ? (
    <button
      type="button"
      aria-label="戻る"
      onClick={() => router.history.back()}
      className={circleButtonClass}
    >
      <BackIcon />
    </button>
  ) : (
    <Link to="/" aria-label="周辺へ" className={circleButtonClass}>
      <BackIcon />
    </Link>
  );
}
