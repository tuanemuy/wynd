"use client";

import { Link, useNavigate } from "@tanstack/react-router";
import { type ReactNode, useEffect, useEffectEvent } from "react";
import { ClockIcon } from "@/components/ui/icons";
import { LoadingCard } from "@/components/ui/LoadingCard";

/** Leads on to the store that this one was merged into. */
export function MovedStore({
  storeId,
  to = "/stores/$storeId",
  label = "統合先のお店を開いています…",
  children = <LoadingCard />,
}: {
  storeId: string;
  to?: "/stores/$storeId" | "/admin/stores/$storeId";
  label?: string;
  /** What is there to see of it already. */
  children?: ReactNode;
}) {
  const navigate = useNavigate();
  const open = useEffectEvent((target: string) =>
    navigate({ to, params: { storeId: target }, replace: true }),
  );
  useEffect(() => {
    open(storeId);
  }, [storeId]);

  return (
    <div role="status" className="space-y-3">
      {children}
      <Link
        to={to}
        params={{ storeId }}
        replace
        className="flex min-h-button items-center justify-center gap-2 rounded-control bg-dock px-4 text-body-strong text-surface"
      >
        <ClockIcon />
        {label}
      </Link>
    </div>
  );
}
