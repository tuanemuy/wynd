import { useEffect, useRef } from "react";

/**
 * Gives the focus to the title of the `WorkScreen` when the screen turned to
 * something else, and the control that had the focus is gone. `shown` stands for
 * what the screen shows.
 */
export function useKeptFocus(shown: string) {
  const before = useRef(shown);
  useEffect(() => {
    if (before.current === shown) return;
    before.current = shown;
    const { activeElement, body } = document;
    if (activeElement && activeElement !== body) return;
    document.querySelector<HTMLElement>("main h1")?.focus();
  }, [shown]);
}
