"use client";

import { Link, useCanGoBack, useRouter } from "@tanstack/react-router";
import { BackIcon } from "@/components/ui/icons";

/** The circle is a little smaller than what takes the tap. */
const buttonClass =
  "group -m-[1.15px] flex size-11 shrink-0 items-center justify-center rounded-999 active:opacity-70";

const circle = (
  <span className="flex size-[41.7px] items-center justify-center rounded-999 bg-surface group-hover:bg-pale">
    <BackIcon />
  </span>
);

/** Goes to where the user came from, or to `to` from outside. */
export function BackButton({
  to,
  label,
  replace = false,
}: {
  to: "/" | "/saves" | "/admin" | "/account" | "/owner";
  /** Names the link to `to`. */
  label: string;
  /** Leaves no way back to a step of the same work. */
  replace?: boolean;
}) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return canGoBack ? (
    <button
      type="button"
      aria-label="戻る"
      onClick={() => router.history.back()}
      className={buttonClass}
    >
      {circle}
    </button>
  ) : (
    <Link to={to} replace={replace} aria-label={label} className={buttonClass}>
      {circle}
    </Link>
  );
}
