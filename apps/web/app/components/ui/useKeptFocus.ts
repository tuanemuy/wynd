import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

/** What tells best where the person is: the title of the screen or the dialog. */
function titleOnTop(): HTMLElement | null {
  const dialog = [...document.querySelectorAll("dialog[open]")].at(-1);
  return dialog
    ? dialog.querySelector<HTMLElement>("h2, input")
    : document.querySelector<HTMLElement>("main h1");
}

/**
 * Gives the focus to the title when the control that had it is gone, such as a
 * button that takes away what it stands on. Without it the focus falls to the
 * start of the page, and nothing is read out. The app uses it once, for all
 * screens.
 *
 * A screen that has a better place moves the focus there itself. Another page
 * starts at its own beginning.
 */
export function useKeptFocus() {
  const router = useRouter();
  useEffect(() => {
    let last: Readonly<{ element: Element; page: string }> | null = null;
    const remember = () => {
      const { activeElement, body } = document;
      last =
        activeElement && activeElement !== body
          ? { element: activeElement, page: router.state.location.pathname }
          : null;
    };
    const keep = () => {
      if (last === null || last.element.isConnected) return;
      const { activeElement, body } = document;
      if (
        (activeElement && activeElement !== body) ||
        last.page !== router.state.location.pathname
      ) {
        return remember();
      }
      // Until there is one: the screen may still be loading.
      const title = titleOnTop();
      if (!title) return;
      if (title.tabIndex < 0) title.tabIndex = -1;
      title.focus({ preventScroll: true });
    };

    const observer = new MutationObserver(keep);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      // A dialog gives the focus back when it closes.
      attributeFilter: ["open"],
    });
    document.addEventListener("focusin", remember);
    // A press beside all controls lets the focus go.
    document.addEventListener("click", remember, true);
    return () => {
      observer.disconnect();
      document.removeEventListener("focusin", remember);
      document.removeEventListener("click", remember, true);
    };
  }, [router]);
}
