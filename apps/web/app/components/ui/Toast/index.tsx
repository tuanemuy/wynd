"use client";

/**
 * Tells above the navigation what an operation did. Keep it mounted, with
 * `null` while there is nothing to say, so that screen readers announce it.
 */
export function Toast({
  message,
  onClose,
}: {
  message: string | null;
  onClose: () => void;
}) {
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-above-nav z-20 mx-auto max-w-[480px] px-5"
    >
      {message === null ? null : (
        <div className="pointer-events-auto flex min-h-[52px] items-center justify-between rounded-20 bg-dock pr-2 pl-5 text-control text-surface">
          <span className="py-2">{message}</span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 shrink-0 rounded-12 px-3 hover:bg-selected focus-visible:-outline-offset-4 focus-visible:outline-surface active:opacity-70"
          >
            閉じる
          </button>
        </div>
      )}
    </div>
  );
}
