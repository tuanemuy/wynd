import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import type { ComponentProps } from "react";
import { z } from "zod";
import { parseCategories } from "@/components/explore/search";
import { Saves } from "@/components/saves/Saves";
import { validateSavesSearch } from "@/components/saves/search";
import { Screen } from "@/components/ui/Screen";
import { errorResponseMiddleware } from "@/presentation/errorResponseMiddleware";
import { buildHead } from "@/presentation/head";
import { useReconcile } from "@/presentation/reconcile";
import { loadServerDeps } from "@/presentation/serverAction";
import { validateInput } from "@/presentation/validator";

const loadMySaves = createServerFn({ method: "GET" })
  .middleware([errorResponseMiddleware])
  .validator(
    validateInput(
      z.object({
        categories: z.string().optional().transform(parseCategories),
      }),
    ),
  )
  .handler(async ({ data: { categories } }) => {
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/bookmark/listMySaves"),
    );
    const { withUser } = await import("@/presentation/viewer");
    return withUser(
      container,
      (userId) =>
        module.listMySaves({ container, input: { userId, categories } }),
      [],
    );
  });

export const Route = createFileRoute("/saves")({
  validateSearch: validateSavesSearch,
  loaderDeps: ({ search: { categories } }) => ({ categories }),
  // Changing the view does not load the saves again.
  shouldReload: ({ cause }) => cause !== "stay",
  loader: ({ deps }) => ({ saves: loadMySaves({ data: deps }) }),
  head: ({ match }) => {
    const config = match.context?.config;
    if (!config) return {};
    return buildHead(config, {
      title: `保存したお店 | ${config.siteName}`,
      path: "/saves",
    });
  },
  component: SavesPage,
  errorComponent: SavesFailure,
});

function SavesPage() {
  const { saves } = Route.useLoaderData();
  return <SavesScreen result={saves} />;
}

function SavesFailure() {
  return <SavesScreen result={null} />;
}

function SavesScreen({ result }: Pick<ComponentProps<typeof Saves>, "result">) {
  const reload = useReconcile();
  const navigate = Route.useNavigate();
  return (
    <Screen current="saves">
      <Saves
        search={Route.useSearch()}
        result={result}
        countSaves={async (categories) =>
          (await loadMySaves({ data: { categories } })).length
        }
        onRetry={reload}
        onChange={(change) =>
          navigate({
            search: (previous) =>
              validateSavesSearch({ ...previous, ...change }),
            replace: true,
            resetScroll: false,
          })
        }
      />
    </Screen>
  );
}
