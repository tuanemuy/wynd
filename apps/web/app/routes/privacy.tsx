import { createFileRoute } from "@tanstack/react-router";
import { PrivacyPolicy } from "@/components/privacy/PrivacyPolicy";
import { BackBar } from "@/components/ui/BackBar";
import { Screen } from "@/components/ui/Screen";
import { buildHead } from "@/presentation/head";

export const Route = createFileRoute("/privacy")({
  head: ({ match }) => {
    const config = match.context?.config;
    if (!config) return {};
    return buildHead(config, {
      title: `プライバシーポリシー | ${config.siteName}`,
      path: "/privacy",
    });
  },
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <Screen current="account">
      <BackBar to="/account" label="アカウントへ">
        <h1 tabIndex={-1} className="text-headline">
          プライバシーポリシー
        </h1>
      </BackBar>
      <div className="mt-5">
        <PrivacyPolicy />
      </div>
    </Screen>
  );
}
