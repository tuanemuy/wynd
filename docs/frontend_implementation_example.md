# Frontend Implementation Guide

How to write the code in `apps/web/app` with TanStack Start (React Server Components enabled) and React 19.3. For the principles, see `AGENTS.md`. The examples are sketches in the shape to follow; `routes/index.tsx` (streamed data) and `routes/stores/$storeId.tsx` (an awaited server component) are real ones.

- **Server components fetch and call usecases.** A loader is a thin proxy that pulls a server component in as an RSC payload.
- **Expected failures are data, defects are exceptions.** A usecase returns a union on `kind`, and the component decides what to show for each. An exception ends in the route's `errorComponent`.
- **Carve out only what needs client state with `"use client"`.**
- **Call a server function from the client through `useServerFn(fn)`**, so that a `redirect` thrown on the server navigates.

## Routes and server components

A route passes its URL to a server component and sends the rendered result to the client. The router cache owns that payload, and `useReconcile()` renews it.

```tsx
// apps/web/app/routes/stores/$storeId.tsx
const renderStoreDetail = createServerFn({ method: "GET" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(storeParamsSchema))
  .handler(async ({ data }) => {
    const { StoreDetail } = await import("@/components/store/StoreDetail");
    return { StoreDetail: renderServerComponent(<StoreDetail {...data} />) };
  });

export const Route = createFileRoute("/stores/$storeId")({
  staleTime: import.meta.env.DEV ? 0 : Number.POSITIVE_INFINITY,
  loader: ({ params }) => renderStoreDetail({ data: params }),
  component: StorePage,
});

function StorePage() {
  const { StoreDetail } = Route.useLoaderData();
  return (
    <Deferred promise={StoreDetail} fallback={<StoreDetailSkeleton />}>
      {(content) => content}
    </Deferred>
  );
}
```

- **Return the promise of `renderServerComponent` without awaiting it.** Navigation then settles at once, and the fragment streams in under the skeleton. Await it only when the page can't show anything without it, such as when its status or its `head` depends on the result; the router's `defaultPendingComponent` covers that wait.
- **A streamed route needs the `staleTime` above.** With `0`, a revisit makes a new promise and the list flashes back to its skeleton. Data others change needs a shorter one, or an explicit reload.
- **Keep server-only imports inside the handler**, as dynamic imports. The framework strips the body of a handler from the client bundle, but not the static imports of the file.
- **A layout that stays while its pages change belongs in the parent route's `component`**, not in the RSC payload of a page. Otherwise it remounts on each navigation and loses its state.
- **`notFound()` and `redirect()`** are thrown, and the router handles them.

### Data in a server component

```tsx
// apps/web/app/components/store/StoreDetail/index.tsx
const loadStore = cache(
  serverData(
    () => import("@repo/core/application/store/getPublicStore"),
    ({ container }, { getPublicStore }, storeId: StoreId) =>
      getPublicStore({ container, input: { storeId } }),
  ),
);

export async function StoreDetail({ storeId }: { storeId: StoreId }) {
  const result = await loadStore(storeId);
  if (result.kind === "NotFound") return <StoreUnavailable />;
  return <StoreHeader store={result.store} />;
}
```

`serverData` (`presentation/serverAction.ts`) loads the container and the usecase module together, dynamically. `cache()` makes several calls with the same arguments run once per request.

`serverData` takes no schema on purpose: it is for internal calls, with values that have already passed a transport boundary. External input is validated once, where it enters:

| Input | Validated by |
| --- | --- |
| URL search params | the route's `validateSearch` |
| Input of a server function, including path params a loader passes on | `.validator(validateInput(schema))` |

A schema that a client component or a validator imports must not pull in `@repo/core/domain/*` or `@repo/core/application/*` at run time. Keep it in `components/${domain}/schema.ts`.

### Loading

- **`Deferred`** (`components/ui/Deferred`) is for a fragment that belongs to the URL. Don't replace it with a bare `<Suspense>` + `use()`: it adopts a new promise inside a transition, so that reconciling a mutation doesn't flash the skeleton and remount the islands inside. The reasons are in its JSDoc. It also takes a promise of plain data, for content that only the client can lay out, such as a list that turns into a map. Where the content changes with every gesture, as on the map of the nearby screen, pass `animated={false}`: a press that comes while a view transition starts is lost.
- **A skeleton** has the layout of the content it stands for, so that nothing moves when the content arrives. Its container has one `role="status"`; the bars (`components/ui/Skeleton`) are `aria-hidden`.
- **`defaultPendingComponent`** (`router.tsx`) is for a route whose loader blocks.

## Server functions

```ts
// apps/web/app/components/bookmark/action.ts
export const setMemoFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(setMemoSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/bookmark/setMemo"),
    );
    const { StoreId } = await import("@repo/core/domain/shared/id");
    const { withUser } = await import("@/presentation/viewer");
    const input = { storeId: StoreId.create(data.storeId), memo: data.memo };
    return withUser(
      container,
      (userId) => module.setMemo({ container, input: { ...input, userId } }),
      { kind: "NotSaved" },
    );
  });
```

- `POST` for what changes state, `GET` for what reads.
- **Always `.middleware([errorResponseMiddleware])`.** It turns an exception of the validator or the handler into an `AppServerError` with an HTTP status, logs outages, and removes their details from what the client gets.
- **Write the chain from `createServerFn` to `.handler` at the place that exports it.** The RSC plugin looks for the literal call in the same module; a chain that starts from an imported builder fails to build.
- **The handler decides who the user is**, from the request. An id the client sends for that is never trusted. `presentation/viewer.ts` reads the session cookie: `currentViewer` tells who it is, `withUser` answers for a visitor without a user, and `withNewUser` makes the visitor a guest first, for the operations that create a save. `signIn` and `signOut` change the user of the device, and the token of the session never reaches a script.
- **Send a record of the user through `sendRecord`** (`components/bookmark/sendRecord.ts`). It sends them one at a time over all tabs, because the first one creates the user of the device and sets the cookie. A login and a logout take their turn there too. After either, clear the router cache (`router.clearCache()`), which holds screens of the user before.
- A server function that only client components import needs no registration: `apps/web/vite/serverFnDiscovery.ts` feeds it to the compiler ([TanStack/router#7943](https://github.com/TanStack/router/issues/7943)). Remove it once that issue is fixed.
- CSRF: `apps/web/app/start.ts` rejects a cross-site request with 403. Keep `createCsrfMiddleware` there, because defining `start.ts` turns off the default one, and set `APP_URL` to the URL the browser sees.

## Mutations

Fetching in a server component, interacting in a `"use client"` island, and React 19 primitives for the immediate response are three layers, and the third is not optional.

### Who owns a mutation

- **A change inside an item** (a memo, a toggle) belongs to the item. It survives the change, so it owns the server function, its `useOptimistic` and its error.
- **A change of list membership** (add, remove) belongs to the owner of the list: a client island that holds the list with `useOptimistic`, seeded by the server. A removed item unmounts before its request settles, and an error it owned would vanish with it.

### An action

```tsx
"use client";

export function MemoField({ storeId, memo }: Props) {
  const reconcile = useReconcile();
  const setMemo = useServerFn(setMemoFn);
  const [shownMemo, showMemo] = useOptimistic(memo);

  const submit = async (_: string | null, next: string) => {
    try {
      const result = await setMemo({ data: { storeId, memo: next } });
      if (result.kind !== "Updated") return messageOf(result);
      await reconcile();
      return null;
    } catch (error) {
      return displayError(extractSerializedError(error));
    }
  };
  const [message, dispatch, isPending] = useActionState(submit, null);

  const formAction = (formData: FormData) => {
    const next = String(formData.get("memo") ?? "");
    showMemo(next);
    dispatch(next);
  };
  // ...
}
```

- **Reconcile with `await reconcile()`** (`presentation/reconcile.ts`) inside the transition when a loader shows what changed. A bare `router.invalidate()` resolves before the fresh data exists, and the optimistic value blinks back to the old one.
- **Send every mutation of one target through one `useActionState`.** It runs them in order. `useTransition` guarantees none; use it for targets that don't depend on each other, such as deleting several items.
- **Apply the optimistic update beside `dispatch`, not inside the action.** A queued action does not start until the earlier ones have settled. Outside a form action, wrap both in `startTransition`.
- **Return the error from the action** rather than setting a state. An update after an `await` is not part of the transition, so wrap one that remains in `startTransition`.
- **Keep the control operable while it is pending**, and say so with `aria-busy`. Disabling it drops the keyboard focus. The exception is an operation that must not run twice.
- **Move the focus when the focused element goes away**: from a closed editor to its button, from a deleted item to the next one or the heading.
- **Keep what was typed when a mutation fails.** React resets an uncontrolled form when its action settles, so keep the input controlled where that matters. Read the value from `formData`, not from the state: React replays a submit made before hydration, which the state never saw.

## Errors

| What | Reaches the client as | Shown by |
| --- | --- | --- |
| Expected failure | the `kind` of the returned result | the component, with the text of `spec/pages/` |
| Invalid shape, not signed in, forbidden, outage | `AppServerError` | `displayError(extractSerializedError(error))` |
| Exception while a route loads | the same | `errorComponent`, with `sanitizeRouteError(error)` |

- **Read an exception with `extractSerializedError`**, never by class. On a path that bypasses the serialization adapter (`appServerErrorAdapter`), the client gets a plain object, which only this function recognizes.
- An `errorComponent` or `notFoundComponent` of a route stops the error there. `routes/__root.tsx` holds the last ones.
- `displayError` switches on every kind, so a new variant of `SerializedError` is a compile error until it has a text.

## Head

Each page builds its `head` with `buildHead(config, { title, description, path, ogImage })` (`presentation/head.ts`), with `config` from the context of the root route. The browser makes that context by itself (`routes/__root.tsx`), so a navigation needs no request for it. `path` also makes the canonical link. The root route sets only the defaults.

## Styles

- `styles/theme.css` holds the tokens of `spec/design/tokens.md` as Tailwind theme values. Use them (`bg-canvas`, `text-section`), not literal values. Add a missing one there.
- The fonts are served by the app, from `@fontsource-variable/*`: Noto Sans JP by default, and `font-latin` (Manrope) with `tracking-headline` or `tracking-latin` for text without Japanese. Weights are 400 and 500 in Japanese, 500 and 600 in Latin.
- Build a screen from `components/ui`: `Screen` (the column and the navigation), `ResultCard` (empty, failed), `LoadingCards`, `Sheet`, `Toast`, `buttonClass`. Every icon is in `components/ui/icons`.
- Text, lists and sheets go in a column of at most 480px in the center (`components/ui/Page`). The structure doesn't change with the width.
- A control is at least 44px high and wide.

## React 19.3 conventions

### Leave memoization to React Compiler

Don't write `useMemo`, `useCallback`, or `memo`. Use the first two only where you have to control the memoization yourself, such as for a value in an Effect's dependencies.

A component the Compiler can't handle still works, but is left unmemoized without a build error. `babel-plugin-react-compiler` 1.0 skips a component that contains one of these:

- A conditional (`? :`), logical (`&&`, `||`, `??`), or optional chaining (`?.`) expression inside `try`. Compute the value before the `try`.
- A nested function that uses the `catch` parameter. Assign what it needs to a `const` in the `catch` first.
- A `useActionState` action that writes to a ref and reads the state it returns. Pass that state in the `dispatch` payload.

Keep `@babel/core` on version 7. Under version 8, the same plugin also skips components that give a prop a default value.

### Render browser-only parts with `use(browser())`

A part that needs a browser API, such as `localStorage`, calls `use(browser())` (`browser` from `react-dom`) inside `<Suspense>`. The server sends the fallback, and the browser renders the part. Don't use a mounted flag set in `useEffect`, or `typeof window`. The server HTML loses everything inside the closest `<Suspense>`, so put one right around the part.

### Render a Context directly from a server component

A server component can render a Context exported from a `"use client"` module. Don't write a Provider component that only passes its props on.

### Animations

`<ViewTransition>` doesn't animate an optimistic update, which is urgent, or a route navigation, because TanStack Router keeps its state in an external store. To animate navigations, set `defaultViewTransition` in `router.tsx`.

### Heavy parts outside the first screen

`<Hydrate>` ([deferred hydration](https://tanstack.com/start/latest/docs/framework/react/guide/deferred-hydration)) delays the hydration and the JavaScript of a part. It is experimental and not used yet. Put it in a `"use client"` component, don't import the heavy part in the server component as well, and don't wrap `Deferred` in it.
