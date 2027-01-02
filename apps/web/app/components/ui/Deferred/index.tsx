"use client";

import {
  type ReactNode,
  Suspense,
  startTransition,
  type Usable,
  use,
  useLayoutEffect,
  useState,
  ViewTransition,
} from "react";

function Resolved<T>({
  promise,
  children,
}: {
  promise: Usable<T>;
  children: (value: T) => ReactNode;
}) {
  return children(use(promise));
}

/**
 * Streams a deferred RSC payload (or any promise) in under a fallback, and
 * keeps it on screen while mutations reconcile it. `children` renders what the
 * promise resolves to, for a promise of data.
 *
 * Give it a `key` of what the promise was asked for, where a change of that has
 * to show the fallback again.
 *
 * The route loader forwards the `renderServerComponent(...)` promise WITHOUT
 * awaiting it, so navigation settles immediately and the fragment streams in
 * under `fallback`.
 *
 * A new `promise` is adopted inside a transition, never rendered directly.
 * Reconciling a mutation re-runs the loader, which yields a fresh unresolved
 * promise; handing that straight to `use()` would re-suspend the boundary —
 * the fallback flashes and the client islands inside remount, losing their
 * optimistic state. Adopted in a transition, the resolved content stays up
 * until the new payload is ready.
 *
 * That adoption is also what lets an optimistic update settle in one commit.
 * It is scheduled while the mutation that awaits `useReconcile()` is still
 * pending, so React entangles it with that mutation's transition and commits
 * the optimistic revert together with the fresh payload. `useDeferredValue`
 * cannot replace it: a deferred render is not entangled, so the revert would
 * commit first and show the stale content for a frame.
 *
 * Only the fallback → content reveal is animated. `useOptimistic` commits are
 * urgent, so React never runs a view transition for them, and one around the
 * content would hold the reconciling commit back until the animation ends.
 *
 * `animated={false}` leaves that out as well. While a view transition starts,
 * the browser gives a press to the page and not to the control under it, which
 * is lost where a reveal follows what the person does all the time.
 *
 * This is the per-fragment streaming mechanism. For whole-route navigation
 * pending UI, use the router's `defaultPendingComponent` instead.
 */
export function Deferred<T>({
  promise,
  fallback,
  animated = true,
  children,
}: {
  promise: Usable<T>;
  fallback: ReactNode;
  animated?: boolean;
  children: (value: T) => ReactNode;
}): ReactNode {
  // Lazy initializer / updater forms: `Usable` admits `Context`, which is
  // callable, so a bare value would be read as an initializer or updater.
  const [shown, setShown] = useState<Usable<T>>(() => promise);

  // A layout effect, not a passive one: the router resolves `invalidate()` from
  // a layout effect of an ancestor, and layout effects run child-first, so this
  // is scheduled before the awaiting mutation can resume and end its transition.
  useLayoutEffect(() => {
    startTransition(() => setShown(() => promise));
  }, [promise]);

  const content = <Resolved promise={shown}>{children}</Resolved>;
  return animated ? (
    <Suspense fallback={<ViewTransition>{fallback}</ViewTransition>}>
      <ViewTransition update="none">{content}</ViewTransition>
    </Suspense>
  ) : (
    <Suspense fallback={fallback}>{content}</Suspense>
  );
}
