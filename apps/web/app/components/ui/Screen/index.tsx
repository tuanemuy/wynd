"use client";

import { type ReactNode, useState } from "react";
import { UrlSave } from "@/components/bookmark/UrlSave";
import { Nav, type NavItem } from "@/components/ui/Nav";

/**
 * The frame of a screen: the column in the center, the navigation at the
 * bottom, and the save by URL that it opens. The space below the content keeps
 * the last item clear of the navigation.
 */
export function Screen({
  current,
  shared,
  onSharedDone = () => {},
  children,
}: {
  current: NavItem;
  /** What was shared with the app, which opens the save by URL with it. */
  shared?: string | undefined;
  /** Has to take `shared` away. */
  onSharedDone?: () => unknown;
  children: ReactNode;
}) {
  const [adding, setAdding] = useState({ open: false, count: 0 });
  return (
    <>
      <main className="mx-auto w-full max-w-[480px] px-5 pt-3 pb-nav-clearance">
        {children}
      </main>
      <Nav
        current={current}
        onAdd={() =>
          setAdding(({ count }) => ({ open: true, count: count + 1 }))
        }
      />
      <UrlSave
        // Starts anew each time it opens.
        key={`${adding.count}/${shared ?? ""}`}
        open={adding.open || shared !== undefined}
        initialUrl={shared ?? ""}
        onClose={async () => {
          setAdding(({ count }) => ({ open: false, count }));
          if (shared !== undefined) await onSharedDone();
        }}
      />
    </>
  );
}
