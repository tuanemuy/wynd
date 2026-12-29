import { Skeleton } from "@/components/ui/Skeleton";

/** The place of one item while it loads. The caller announces the loading. */
export function LoadingCard() {
  return (
    <div aria-hidden="true" className="rounded-20 bg-surface p-4">
      <Skeleton className="h-[104px]" />
      <Skeleton className="mt-3 h-4 w-[59.4%]" />
      <Skeleton className="mt-3 h-3 w-[81.1%]" />
    </div>
  );
}

export function LoadingCards() {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">読み込み中</span>
      <LoadingCard />
      <LoadingCard />
    </div>
  );
}
