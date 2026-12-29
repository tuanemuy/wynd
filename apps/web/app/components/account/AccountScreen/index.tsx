import type { ReactNode, RefObject } from "react";
import { Screen } from "@/components/ui/Screen";

export function AccountScreen({
  heading,
  children,
}: {
  heading?: RefObject<HTMLHeadingElement | null>;
  children: ReactNode;
}) {
  return (
    <Screen current="account">
      <h1
        ref={heading}
        tabIndex={-1}
        lang="en"
        className="mt-[3px] mb-3 flex h-11 items-center font-latin text-headline font-semibold tracking-headline outline-none"
      >
        Account
      </h1>
      {children}
    </Screen>
  );
}
