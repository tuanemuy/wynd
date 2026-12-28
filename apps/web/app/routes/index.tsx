import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/components/ui/Page";
import { buildHead } from "@/presentation/head";

export const Route = createFileRoute("/")({
  head: ({ match }) => {
    const config = match.context?.config;
    return config ? buildHead(config, { path: "/" }) : {};
  },
  component: HomePage,
});

function HomePage() {
  const { config } = Route.useRouteContext();
  return (
    <Page>
      <h1 className="font-latin text-headline font-semibold tracking-[-0.03em]">
        {config.siteName}
      </h1>
      <p>{config.defaultDescription}</p>
    </Page>
  );
}
