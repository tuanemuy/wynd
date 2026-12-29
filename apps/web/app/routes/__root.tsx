import { getContainer } from "@repo/core/application/di/containerStore";
import { content } from "@repo/core/config";
import {
  createRootRoute,
  type ErrorComponentProps,
  HeadContent,
  Link,
  Outlet,
  Scripts,
  useRouter,
} from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { createIsomorphicFn } from "@tanstack/react-start";
import type { ReactNode } from "react";
import { NoticeBoard } from "@/components/bookmark/NoticeBoard";
import { buttonClass } from "@/components/ui/Button";
import { Page } from "@/components/ui/Page";
import { ServiceWorker } from "@/components/ui/ServiceWorker";
import { useKeptFocus } from "@/components/ui/useKeptFocus";
import { sanitizeRouteError } from "@/presentation/errorDisplay";
import { buildHead } from "@/presentation/head";
import appCss from "../styles/index.css?url";

/**
 * The browser makes the context by itself, so that a navigation without a
 * connection fails where the page loads its content, not here.
 */
const loadAppContext = createIsomorphicFn()
  .server(async () => {
    const [{ config }, { renewUserCookie }] = await Promise.all([
      getContainer(),
      import("@/presentation/viewer"),
    ]);
    renewUserCookie();
    return { config };
  })
  .client(async () => ({
    config: { ...content, appUrl: window.location.origin },
  }));

export const Route = createRootRoute({
  staleTime: import.meta.env.DEV ? 0 : Number.POSITIVE_INFINITY,
  beforeLoad: () => loadAppContext(),
  // A page holds the records of a user. The way back in the history must not
  // show them after a logout, nor what came before a login.
  headers: () => ({ "Cache-Control": "no-store" }),
  head: ({ match }) => {
    const links = [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", type: "image/png", href: "/icons/icon-192.png" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
    ];
    const config = match.context?.config;
    // The canonical link is left to each page: this one has no single URL.
    return config ? { meta: buildHead(config).meta, links } : { links };
  },
  shellComponent: RootDocument,
  component: App,
  errorComponent: RootFailure,
  notFoundComponent: () => (
    <Message title="ページが見つかりません">
      <p>URLが間違っているか、ページがなくなっています。</p>
    </Message>
  ),
});

function App() {
  useKeptFocus();
  return (
    <NoticeBoard>
      <Outlet />
      <ServiceWorker />
    </NoticeBoard>
  );
}

function RootFailure({ error }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <Message title="表示できませんでした">
      <p role="alert">{sanitizeRouteError(error)}</p>
      <button
        type="button"
        onClick={() => router.invalidate()}
        className={buttonClass("primary")}
      >
        再読み込み
      </button>
    </Message>
  );
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Page>
      <h1 className="text-section">{title}</h1>
      {children}
      <Link
        to="/"
        className="inline-flex min-h-11 items-center underline underline-offset-4"
      >
        トップへ戻る
      </Link>
    </Page>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        {import.meta.env.DEV ? <TanStackRouterDevtools /> : null}
        <Scripts />
      </body>
    </html>
  );
}
