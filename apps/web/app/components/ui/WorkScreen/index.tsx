import type { ComponentProps, ReactNode } from "react";
import { BackButton } from "@/components/ui/BackButton";

/**
 * The frame of the screens to manage stores, which have no navigation. The space
 * below the content keeps the last item clear of the notices.
 */
export function WorkScreen({
  title,
  titleLang = "en",
  storeName,
  back,
  action,
  children,
}: {
  /** In English, as the headings of the design, or the name of a store. */
  title: string;
  titleLang?: "en" | "ja";
  /** Stands above the title of a step in the work on a store. */
  storeName?: string | undefined;
  /** Where the way back leads from outside. Absent for the first screen. */
  back?: ComponentProps<typeof BackButton>;
  action?: ReactNode;
  children: ReactNode;
}) {
  const latin = "font-latin outline-none [overflow-wrap:anywhere]";
  return (
    <main className="mx-auto w-full max-w-[480px] px-5 pt-3 pb-32">
      {back ? (
        <header className="-mx-1.5 mb-[21.3px] flex h-[41.7px] items-center gap-[9.6px]">
          <BackButton {...back} />
          <div className="min-w-0 grow -translate-y-[1.2px]">
            {storeName === undefined ? null : (
              <p className="mt-[1.2px] truncate text-caption text-muted">
                {storeName}
              </p>
            )}
            <h1
              lang={titleLang}
              // For `useKeptFocus`.
              tabIndex={-1}
              className={
                titleLang === "ja"
                  ? "truncate text-headline outline-none"
                  : storeName === undefined
                    ? `${latin} text-headline font-semibold tracking-headline`
                    : `${latin} mt-px text-section font-medium tracking-latin`
              }
            >
              {title}
            </h1>
          </div>
          {action}
        </header>
      ) : (
        <header className="mt-1.5 mb-3 flex h-11 items-center gap-2">
          <h1
            lang="en"
            className={`${latin} grow text-headline font-semibold tracking-headline`}
          >
            {title}
          </h1>
          {action}
        </header>
      )}
      {children}
    </main>
  );
}
