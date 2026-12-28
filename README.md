# wynd

街をフォローするためのアプリ。SNSをやっている街の店を地図と一覧で探し、それぞれのSNSでフォローする。

設計は [`spec/index.md`](spec/index.md) にある。

コードは [tanstack-start-template](https://github.com/tuanemuy/tanstack-start-template) を土台にしている。以下は、その構成と使い方の説明。

## Features

- **TanStack Start + React 19 / RSC** — File-based routing (TanStack Router), server components as the default for data fetching, mutations driven through server functions.
- **Interactive by default** — Server functions are only the transport; `useActionState` / `useTransition` / `useOptimistic` sit on top for instant feedback. The `/todo` route is the worked example (optimistic toggle, optimistic inline edit, optimistic list add/remove). Skipping this layer is what produces a round-trip-only, sluggish UI.
- **Hexagonal architecture + DDD** — Enforces a one-way dependency flow `domain → application → adapters → presentation`. Side effects are confined to the boundary via port / adapter separation.
- **Drizzle ORM + SQLite dialect** — Schema, migrations, and repositories share a single Drizzle definition. Adapter classes translate driver-specific errors into the shared error contracts.
- **Outbox pattern** — Domain events are persisted in the same transaction as aggregate writes, then a relay publishes them to consumers. At-least-once delivery, no ordering guarantees, idempotency is the subscriber's responsibility.
- **TypeScript / Biome / Vitest / fast-check** — Type checking with `tsc` (TypeScript 7, native compiler), lint and format via Biome, two-tier Vitest setup (unit / integration).
- **Structured error serialization** — Each layer carries its own `kind`-tagged serialized form; presentation composes the union structurally. HTTP status mapping lives only in presentation.

## Directory layout

```
packages/
└─ core/              # @repo/core — framework-free, imported as @repo/core/*
   └─ src/
      ├─ domain/      # entities, value objects, port interfaces, domain events
      ├─ application/ # use cases, UoW, cross-cutting ports (clock / id / logger), DTO projection
      ├─ adapters/    # concrete port implementations (DB, workers, external services)
      └─ lib/         # structural primitives shared by every layer (e.g. CodedError)
apps/
└─ web/               # @repo/web — the TanStack Start app + its configs
   ├─ app/
   │  ├─ presentation/ # server-function entry, error responses, input validation
   │  ├─ routes/       # TanStack Router (file-based)
   │  ├─ components/
   │  ├─ styles/
   │  ├─ worker/       # queue and cron handlers (relay / consumer / pruner / dlq)
   │  └─ server.cloudflare.ts # server entry
   └─ scripts/         # Wrangler config rendering
infra/                # cloudflare (Pulumi)
docs/                 # implementation pattern examples + runtime guide
spec/                 # entry point for the /spec workflow
```

For the deeper rationale, see [`AGENTS.md`](AGENTS.md), [`docs/backend_implementation_example.md`](docs/backend_implementation_example.md), and [`docs/frontend_implementation_example.md`](docs/frontend_implementation_example.md).

## Runtime

Cloudflare Workers + D1 + Queues. One Worker serves HTTP, the queues and the crons.

- Deploying and operating it: [`docs/runtime_cloudflare.md`](docs/runtime_cloudflare.md)
- D1's limits: [`docs/storage_design.md`](docs/storage_design.md)

## Requirements

- Node.js (the `flake.nix` / `.envrc` direnv environment is recommended)
- pnpm
- A Cloudflare account, only to deploy

## Quick Start

The default scripts target Cloudflare Workers + D1, run locally — no Cloudflare account is needed.

```bash
pnpm install
pnpm db:generate           # generate SQL from the Drizzle schema
pnpm db:migrate            # apply it to the local D1
pnpm dev                   # vite dev (workerd) on http://localhost:3000
```

For a production build:

```bash
pnpm build
pnpm start
```

Deploying and operating it: [`docs/runtime_cloudflare.md`](docs/runtime_cloudflare.md).

## Development commands

```bash
pnpm dev                         # alias of pnpm dev:cf
pnpm dev:cf                      # vite dev (Cloudflare / workerd)

pnpm build                       # alias of pnpm build:cf
pnpm build:cf

pnpm start                       # alias of pnpm start:cf
pnpm start:cf                    # wrangler dev over the build output

pnpm typecheck                   # tsc (TypeScript 7 native compiler)
pnpm lint                        # Biome lint
pnpm lint:fix                    # Biome check --write
pnpm format                      # Biome format --write
pnpm format:check

pnpm test                        # unit + integration
pnpm test:unit                   # Vitest (unit)
pnpm test:integration            # integration suite
pnpm test:e2e                    # Playwright (Chromium, Cloudflare D1)
```

Recommended routine after changes:

```bash
pnpm typecheck && pnpm lint:fix && pnpm format
```

## Database migrations

No migrations are committed yet: `schema.ts` still holds the sample Todo. Generate the SQL once wynd's schema is in place, and commit it from then on.

```bash
pnpm db:generate                       # generate D1 SQL (alias of db:generate:cf)
pnpm db:migrate                        # wrangler d1 migrations apply, local D1 (alias of db:migrate:cf)
```

For per-stage D1 migration management, see [`docs/runtime_cloudflare.md`](docs/runtime_cloudflare.md).

## License

Undecided (private).
