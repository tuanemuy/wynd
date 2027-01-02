# AGENTS.md

Guidance for coding agents working in this repository. What to build is in `spec/`: read `spec/index.md` first. The names in the code are those of `spec/domains/`.

## Principles

- Prioritize type safety; lean on TypeScript's type system fully.
- Prefer stateless, pure functional code in domain / application layers. Adapter classes are fine when they encapsulate a single external resource and keep mutable state internal.
- Make illegal states unrepresentable at the type level before falling back to runtime checks.
- Default to no comments. Add one only when the WHY is non-obvious — a hidden constraint, an invariant, a workaround. Library-level JSDoc on exported APIs is welcome.
- Validate at the boundaries (transport in, value-object construction); trust the static type in between.
- Keep cross-cutting concerns (clock, id generation, logging) behind ports so domain and application code stays deterministic and testable.

## Workspace layout

pnpm monorepo. One lockfile at the root; packages resolve each other via package `exports` pointing straight at `.ts` sources (no build step for internal packages). `@repo/core` exposes a single flat rule — `"./*": "./src/*.ts"` — so every subpath maps 1:1 to a file and there is no barrel to import from.

- `packages/core` (`@repo/core`) — domain / application / adapters + shared `lib/` primitives. Framework-free; imported everywhere as `@repo/core/*`.
- `apps/web` (`@repo/web`) — the TanStack Start app: routes, components, the presentation layer, the server entry, the scheduled jobs, `scripts/`, and the runtime configs (vite / wrangler / drizzle).
- `infra/cloudflare/pulumi` (`@repo/infra-cloudflare`) — the D1 database, the buckets and the domain, by Pulumi. Pinned to TypeScript 6 on purpose: `@pulumi/pulumi` peers on `typescript <7` because its Node runtime uses the compiler's programmatic API, which TypeScript 7.0 does not ship. Do not bump it with the rest of the workspace until Pulumi widens that range.
- Root — shared tooling only: Biome, TypeScript, vitest orchestration configs, delegating scripts, and `scripts/` for checks over the whole repo. `apps/web` and `packages/core` declare no `typescript` of their own — their `tsc` is the root's (pnpm puts the workspace root's `node_modules/.bin` on every package script's `PATH`), so there is one compiler version to bump; only `infra/cloudflare/pulumi` pins its own. `@types/*` are publicly hoisted (see `pnpm-workspace.yaml`) so `.d.ts` files inside the pnpm store can resolve `react` / `vitest` types.

A future app (MCP server, CLI, …) is a new `apps/*` package that declares `"@repo/core": "workspace:*"` and owns its DI wiring or reuses one from `packages/core/src/application/di/`. No tsconfig `paths` mirror is needed.

## Development Commands

The versions of Node.js and the other tools are in `mise.toml`, the one of pnpm in `packageManager` of `package.json`. CI reads both files.

Run from the repo root — root scripts delegate to `@repo/web` where relevant:

- `pnpm dev` / `pnpm build` / `pnpm start`
- `pnpm lint` / `pnpm lint:fix` / `pnpm format` / `pnpm format:check` (Biome, whole repo)
- `pnpm typecheck` (root `tsc` for the vitest configs and `scripts/` + `pnpm -r typecheck` across packages)
- `pnpm test` / `pnpm test:unit` / `pnpm test:integration` (vitest runs at the root, spanning `apps/web` and `packages/core`)
- `pnpm test:e2e` (Playwright over the Cloudflare D1 build; not part of `pnpm test`)
- `pnpm check:testcases [ID prefix…]` (matches the IDs in `spec/testcases/` with the names of the tests; CI requires all of them)
- `pnpm db:generate --name=<what_changes>` (writes a migration from `schema.ts`; commit it) / `pnpm db:migrate` (applies the migrations to the local D1) / `pnpm db:seed` (fills it with made-up stores; E2E uses the same)
- Read `docs/test.md` before writing or changing a test
- Web-only scripts not delegated at the root: `pnpm --filter @repo/web <script>` (or run inside `apps/web`)

After changes: `pnpm typecheck && pnpm lint:fix && pnpm format`.

## Architecture

Hexagonal architecture with DDD. Dependencies point inward: presentation → application → domain, with adapters implementing ports defined inward of them.

### Layers

- **Domain** (`packages/core/src/domain/`) — Pure business logic: entities, value objects, domain services, and the ports for storage and for other domains. One directory per domain of `spec/domains/`, and `shared/` for the shared kernel. No I/O, no framework, no ambient time / id generation. Returns `Result` for the failures the spec names.
- **Application** (`packages/core/src/application/`) — Use cases that orchestrate the domain, the container types and their wiring (`di/`), the `Logger` port, and application-level errors. DTO projection for the presentation layer lives here.
- **Adapters** (`packages/core/src/adapters/`) — Concrete implementations of ports per provider (`d1/`, `system/`, external APIs). Translate driver-specific errors into the shared error contracts.
- **Presentation** (`apps/web/app/presentation/`) — Framework-specific cross-cutting utilities for TanStack Start: server-function entry point, error-response middleware, transport-boundary input validation, error display helpers. The full `SerializedError` union is assembled here from each layer's variants.

### Not a layer

- `packages/core/src/lib/` — Shared structural primitives (`Result`, the `CodedError` base, structural pieces of the serialized-error contract) that every layer may use. Living outside the layered tree is what lets all four layers depend on it without violating the inward-only direction.

### Frontend

TanStack Start with React 19 / RSC, TanStack Router (file-based routes), Tailwind v4. Components live under `apps/web/app/components/`, routes under `apps/web/app/routes/`, and the design tokens of `spec/design/tokens.md` in `apps/web/app/styles/theme.css`. React Compiler memoizes the browser code, so don't write `useMemo`, `useCallback`, or `memo` in new code; the exceptions are in `docs/frontend_implementation_example.md`.

- Fetch data and invoke usecases in async server components. Use server functions for mutations and loader bridges.
- Drive client mutations through React 19 primitives (`useActionState` / `useTransition` / `useOptimistic`) directly, not through custom wrappers. Every mutation shows a pending or optimistic state at once: a server function wired straight to a `<form>` without one is the default failure mode.
- A change inside an item belongs to the item, and a change of list membership to the owner of the list, a client island.
- A mutation of what a loader shows ends by awaiting `useReconcile()` inside its transition, not a bare `router.invalidate()`.
- Stream a fragment that belongs to the URL under `Deferred`, not under a bare `<Suspense>` + `use()`. The router's pending component is only for a loader that blocks.

The rules in full, with the reasons, are in `docs/frontend_implementation_example.md`.

## Key concepts

- **Aggregate = one row** — one statement reads all of an aggregate. Lists inside it (links, visits) are JSON in the row. A side table exists only for uniqueness or for a search.
- **Unit of Work** — a transactional usecase runs inside `unitsOfWork.<domain>.run((tx) => …)`; `tx` holds the repositories it may touch. Scopes are serializable: a commit validates every read of the scope, and when one no longer holds, `work` runs again from the start, four times in all before `Conflict`. So `work` has no effects outside the scope, awaits each call before one that depends on it, and doesn't call the repositories of the container. A `Result` with an error does not roll back; throw to roll back. The rules are in `docs/backend_implementation_example.md`, how it works on D1 in `docs/storage_design.md`.
- **Calls outside a unit of work** — a method of `container.repositories` is a scope of its own. It runs again up to 20 times under contention, then throws a `SystemError`.
- **Versions** — `save(entity, expectedVersion)` returns `VersionConflict` when the caller decided on an old version. That is an outcome for the user; contention between scopes never shows up as one.
- **Retry strategy** — contention is the only thing that is retried, in one place (`adapters/d1/unitOfWork.ts`). A failure of the database or of an external service is not retried: it surfaces as a `SystemError`.
- **Ids** — made by the `IdGenerator` port (UUIDv7). The format has no meaning: every other place takes any non-empty string.
- **Input validation** — validated at exactly two points: the transport boundary (shape / DoS) and value-object construction (business invariants). Usecases trust the static type in between. On the frontend the transport boundary is the route's `validateSearch` (URL params) or a server function's `.validator(validateInput(schema))` (client-posted payloads); `serverData` is **internal-only** and intentionally schemaless — never feed unvalidated external input through it.
- **Migrations are committed** — `packages/core/src/adapters/d1/migrations/`. Change `schema.ts`, generate, review the SQL, and commit both. Never edit a migration that has been deployed.

## Error handling

A failure is either expected or not:

- **Expected** (the spec names it): a value. Domain and ports return `Result<T, E>` (`packages/core/src/lib/result.ts`) with errors of the form `{ kind: "…" }`. Usecases return a discriminated union on `kind`, with the names of `spec/usecases/`.
- **A defect or an outage**: an exception. `SystemError` for a failure of the storage or an external service, a plain `Error` for a broken precondition. The domain and the usecases throw nothing else. The presentation layer, before it calls a usecase, may throw `UnauthorizedError` or `ForbiddenError`.

`Conflict` and `NestedUnitOfWork` are exceptions too, because they end a scope from outside of `work`. A usecase turns `Conflict` into its `Conflict` result.

- Exceptions that cross to the client carry their own `kind`-tagged serialized form (`toSerialized()`). The presentation layer serializes structurally — no enumeration of concrete classes.
- Identify an error with its `isXxx` guard, never `instanceof` (`biome/noErrorInstanceof.grit` enforces it). SSR and RSC are separate module graphs in one process, so the same class exists twice and `instanceof` is false across them.
- HTTP status mapping is presentation-only, driven by the serialized `kind`. Errors themselves do not carry transport concerns.
- Avoid broad `try / catch` in ordinary application logic. Use it only at explicit boundaries: adapters translating driver errors, the server-function middleware (`errorResponseMiddleware`), and `handleScheduled`, which runs the remaining jobs of a cron after one fails.

## Runtime

Cloudflare Workers + D1. One Worker — `apps/web/app/server.cloudflare.ts` (fetch / scheduled) over `apps/web/app/worker/cloudflare/handlers.ts`, wired by `packages/core/src/application/di/serverCloudflare.ts`. What it needs is `ServerEnv` in `di/serverEnv.ts`: a new setting goes there and into `wrangler.toml` and both `.tpl` files, which `deployConfig.test.ts` compares.

Operational guidance is in `docs/runtime_cloudflare.md`; D1's limits and the unit of work on D1 are in `docs/storage_design.md`.

## Examples

具体的な実装パターンは `docs/backend_implementation_example.md` / `docs/frontend_implementation_example.md` を参照。
