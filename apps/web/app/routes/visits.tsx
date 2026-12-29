import type { MyVisit } from "@repo/core/application/bookmark/listMyVisits";
import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { type ReactNode, type RefObject, useRef } from "react";
import { BackButton } from "@/components/ui/BackButton";
import { Deferred } from "@/components/ui/Deferred";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { LoadingCards } from "@/components/ui/LoadingCard";
import { Screen } from "@/components/ui/Screen";
import { VisitList } from "@/components/visits/VisitList";
import { errorResponseMiddleware } from "@/presentation/errorResponseMiddleware";
import { buildHead } from "@/presentation/head";
import { useReconcile } from "@/presentation/reconcile";
import { loadServerDeps } from "@/presentation/serverAction";

const loadMyVisits = createServerFn({ method: "GET" })
  .middleware([errorResponseMiddleware])
  .handler(async () => {
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/bookmark/listMyVisits"),
    );
    const { withUser } = await import("@/presentation/viewer");
    const { withPublicIcon } = await import("@/presentation/publicIcon");
    const visits = await withUser<readonly MyVisit[]>(
      container,
      (userId) => module.listMyVisits({ container, input: { userId } }),
      [],
    );
    // The browser may be in another year when it hydrates.
    return {
      visits: visits.map((visit) => ({
        ...visit,
        store: withPublicIcon(visit.store),
      })),
      now: container.clock.now(),
    };
  });

export const Route = createFileRoute("/visits")({
  loader: () => ({ history: loadMyVisits() }),
  head: ({ match }) => {
    const config = match.context?.config;
    if (!config) return {};
    return buildHead(config, {
      title: `チェックイン履歴 | ${config.siteName}`,
      path: "/visits",
    });
  },
  component: VisitsPage,
  errorComponent: VisitsFailure,
});

function VisitsPage() {
  const { history } = Route.useLoaderData();
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <VisitsFrame heading={heading}>
      <Deferred
        promise={history}
        fallback={
          <div className="mt-[19px]">
            <LoadingCards />
          </div>
        }
      >
        {({ visits, now }) => (
          <VisitList visits={visits} now={now} heading={heading} />
        )}
      </Deferred>
    </VisitsFrame>
  );
}

function VisitsFailure() {
  const reload = useReconcile();
  return (
    <VisitsFrame>
      <div className="mt-[133px]">
        <LoadFailure
          title="Couldn’t load check-ins"
          text="通信環境を確認して、もう一度お試しください。"
          onRetry={reload}
        />
      </div>
    </VisitsFrame>
  );
}

function VisitsFrame({
  heading,
  children,
}: {
  heading?: RefObject<HTMLHeadingElement | null>;
  children: ReactNode;
}) {
  return (
    <Screen current="saves">
      <div className="-ml-[5.3px] flex h-[43px] items-center gap-[9.8px]">
        <BackButton to="/saves" label="保存へ" />
        <h1
          ref={heading}
          tabIndex={-1}
          lang="en"
          className="font-latin text-headline font-semibold tracking-headline outline-none"
        >
          Check-ins
        </h1>
      </div>
      {children}
    </Screen>
  );
}
