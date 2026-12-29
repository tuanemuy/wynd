import { createFileRoute } from "@tanstack/react-router";
import { AdminRequired } from "@/components/admin/AdminRequired";
import { loadSurveysFn } from "@/components/admin/action";
import { Surveys } from "@/components/admin/Surveys";
import { Deferred } from "@/components/ui/Deferred";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { LoadingCards } from "@/components/ui/LoadingCard";
import { WorkScreen } from "@/components/ui/WorkScreen";
import { buildHead } from "@/presentation/head";
import { useReconcile } from "@/presentation/reconcile";

const TITLE = "Auto scan";
const BACK = { to: "/admin", label: "確認の一覧へ" } as const;

export const Route = createFileRoute("/admin/surveys")({
  loader: () => ({ page: loadSurveysFn() }),
  head: ({ match }) => {
    const config = match.context?.config;
    if (!config) return {};
    return buildHead(config, {
      title: `自動調査 | ${config.siteName}`,
      path: "/admin/surveys",
    });
  },
  component: SurveysPage,
  errorComponent: SurveysFailure,
});

function SurveysPage() {
  const { page } = Route.useLoaderData();
  return (
    <Deferred
      promise={page}
      fallback={
        <WorkScreen title={TITLE} back={BACK}>
          <LoadingCards />
        </WorkScreen>
      }
    >
      {(result) =>
        result.kind === "Forbidden" ? (
          <AdminRequired title={TITLE} />
        ) : (
          <WorkScreen title={TITLE} back={BACK}>
            <Surveys surveys={result.surveys} />
          </WorkScreen>
        )
      }
    </Deferred>
  );
}

function SurveysFailure() {
  const reload = useReconcile();
  return (
    <WorkScreen title={TITLE} back={BACK}>
      <LoadFailure onRetry={reload} />
    </WorkScreen>
  );
}
