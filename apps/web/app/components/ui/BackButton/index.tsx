"use client";

import { Link, useCanGoBack, useRouter } from "@tanstack/react-router";
import { circleButtonClass } from "@/components/ui/CircleButton";
import { BackIcon } from "@/components/ui/icons";

/** Goes to where the user came from, or to `to` from outside. */
export function BackButton({
  to,
  label,
}: {
  to: "/" | "/saves";
  /** Names the link to `to`. */
  label: string;
}) {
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
    <Link to={to} aria-label={label} className={circleButtonClass}>
      <BackIcon />
    </Link>
  );
}
