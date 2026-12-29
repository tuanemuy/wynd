import { Link } from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";
import { BackButton } from "@/components/ui/BackButton";
import { buttonClass } from "@/components/ui/Button";
import { ResultCard } from "@/components/ui/ResultCard";

/**
 * The frame of the screens for admins, which have no navigation. The space
 * below the content keeps the last item clear of the notices.
 */
export function AdminScreen({
  title,
  storeName,
  back,
  action,
  children,
}: {
  /** In English, as the headings of the design. */
  title: string;
  /** Stands above the title of a step in the work on a store. */
  storeName?: string | undefined;
  /** Where the way back leads from outside. Absent for the first screen. */
  back?: ComponentProps<typeof BackButton>;
  action?: ReactNode;
  children: ReactNode;
}) {
  const latin = "font-latin [overflow-wrap:anywhere]";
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
              lang="en"
              className={
                storeName === undefined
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
        <h1
          lang="en"
          className={`${latin} mt-1.5 mb-3 flex h-11 items-center text-headline font-semibold tracking-headline`}
        >
          {title}
        </h1>
      )}
      {children}
    </main>
  );
}

/** For everyone who opens a screen of the admins without being one. */
export function AdminRequired({ title }: { title: string }) {
  return (
    <AdminScreen title={title} back={{ to: "/", label: "周辺へ" }}>
      <div className="pt-[117px]">
        <ResultCard
          role="alert"
          title="Admin access required"
          action={
            <Link to="/account" className={buttonClass("primary")}>
              アカウントを開く
            </Link>
          }
        >
          管理者のアカウントでログインしてください。
        </ResultCard>
      </div>
    </AdminScreen>
  );
}
