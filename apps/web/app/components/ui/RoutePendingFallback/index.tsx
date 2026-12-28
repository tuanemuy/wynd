import { LoadingCards } from "@/components/ui/LoadingCard";
import { Page } from "@/components/ui/Page";

/**
 * Generic, route-level navigation pending UI.
 *
 * Wired as the router's `defaultPendingComponent`: shown while a route whose
 * loader genuinely blocks resolves (past `defaultPendingMs`). A route that
 * streams its content under `Deferred` settles its loader at once, never
 * triggers this, and shows its own skeleton instead.
 */
export function RoutePendingFallback() {
  return (
    <Page>
      <LoadingCards />
    </Page>
  );
}
