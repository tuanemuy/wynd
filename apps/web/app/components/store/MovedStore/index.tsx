"use client";

import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent } from "react";
import { SpinnerIcon } from "@/components/ui/icons";
import { LoadingCard } from "@/components/ui/LoadingCard";

/** Leads on to the store that this one was merged into. */
export function MovedStore({ storeId }: { storeId: string }) {
  const navigate = useNavigate();
  const open = useEffectEvent((target: string) =>
    navigate({
      to: "/stores/$storeId",
      params: { storeId: target },
      replace: true,
    }),
  );
  useEffect(() => {
    open(storeId);
  }, [storeId]);

  return (
    <div role="status" className="space-y-3">
      <LoadingCard />
      <Link
        to="/stores/$storeId"
        params={{ storeId }}
        replace
        className="flex min-h-button items-center justify-center gap-2 rounded-control bg-dock px-4 text-body text-surface"
      >
        <SpinnerIcon className="animate-spin motion-reduce:animate-none" />
        統合先のお店を開いています…
      </Link>
    </div>
  );
}
