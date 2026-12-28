import type { ReactNode } from "react";

/** The column that holds text and lists, centered on wide screens. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[480px] space-y-4 px-5 py-6">
      {children}
    </main>
  );
}
