import type { ReactNode } from "react";
import { Nav, type NavItem } from "@/components/ui/Nav";

/**
 * The frame of a screen: the column in the center and the navigation at the
 * bottom. The space below the content keeps the last item clear of it.
 */
export function Screen({
  current,
  children,
}: {
  current: NavItem;
  children: ReactNode;
}) {
  return (
    <>
      <main className="mx-auto w-full max-w-[480px] px-5 pt-3 pb-nav-clearance">
        {children}
      </main>
      <Nav current={current} />
    </>
  );
}
