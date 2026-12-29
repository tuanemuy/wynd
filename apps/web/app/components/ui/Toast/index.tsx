"use client";

const ABOVE_NAV = "fixed inset-x-0 bottom-above-nav z-20 mx-auto max-w-[480px]";

const PLACES = {
  aboveNav: `${ABOVE_NAV} px-5`,
  /** A little wider than the cards below it. */
  overCards: `${ABOVE_NAV} mb-2.5 px-[15px]`,
  /** Lower, over a list that goes on behind it. */
  overList: `${ABOVE_NAV} px-[15px]`,
  /** On a screen without the navigation. */
  bottom:
    "fixed inset-x-0 bottom-[max(42px,env(safe-area-inset-bottom))] z-20 mx-auto max-w-[480px] px-[15px]",
  /** The same, where the screen ends higher. */
  higher:
    "fixed inset-x-0 bottom-[max(56px,env(safe-area-inset-bottom))] z-20 mx-auto max-w-[480px] px-[15px]",
  /** Closer to the buttons of a short screen. */
  highest:
    "fixed inset-x-0 bottom-[max(129px,env(safe-area-inset-bottom))] z-20 mx-auto max-w-[480px] px-[15px]",
  /** Above the sheet of a form that is 514px high, or at the top. */
  overForm:
    "fixed inset-x-0 bottom-[min(590px,calc(100dvh-63px))] z-20 mx-auto max-w-[480px] px-[15px]",
  /** Leaves the position to what is around it. */
  inline: "-mx-[5px]",
} as const;

/**
 * Tells what an operation did. Keep it mounted, with `null` while there is
 * nothing to say, so that screen readers announce it.
 */
export function Toast({
  message,
  actionLabel = "閉じる",
  onAction,
  place = "aboveNav",
}: {
  message: string | null;
  actionLabel?: string;
  /** Has to take the message away. */
  onAction: () => void;
  place?: keyof typeof PLACES | undefined;
}) {
  return (
    <div role="status" className={`pointer-events-none ${PLACES[place]}`}>
      {message === null ? null : (
        <div className="pointer-events-auto flex min-h-[51px] items-center justify-between rounded-20 bg-dock pr-2 pl-5 text-control text-surface">
          <span className="py-2">{message}</span>
          <button
            type="button"
            onClick={onAction}
            className="min-h-11 shrink-0 rounded-12 px-3 hover:bg-selected focus-visible:-outline-offset-4 focus-visible:outline-surface active:opacity-70"
          >
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}
