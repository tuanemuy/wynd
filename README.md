# wynd

街をフォローするためのアプリ。SNSをやっている街の店を地図と一覧で探し、それぞれのSNSでフォローする。

設計は [`spec/index.md`](spec/index.md) にある。

## Architecture

- **TanStack Start + React 19 / RSC** — file-based routes, server components for reading, server functions for writing.
- **Hexagonal architecture + DDD** — `packages/core` holds the domain, the usecases and the adapters, and doesn't know the web app.
- **Cloudflare Workers + D1 + R2** — one Worker, one database, and buckets for the images and the map. A unit of work validates its reads at commit, so usecases that run at the same time end as if they had run one after another.
- **TypeScript / Biome / Vitest / fast-check / Playwright** — see [`docs/test.md`](docs/test.md).

```
packages/
└─ core/              # @repo/core — framework-free, imported as @repo/core/*
   └─ src/
      ├─ domain/      # one directory per domain, and shared/
      ├─ application/ # usecases, container (di/), application errors
      ├─ adapters/    # port implementations (d1/, r2/, instagram/, preview/, …)
      └─ lib/         # primitives shared by every layer (Result, CodedError)
apps/
└─ web/               # @repo/web — the TanStack Start app + its configs
   ├─ app/
   │  ├─ presentation/ # server-function helpers, error responses, input validation
   │  ├─ routes/       # TanStack Router (file-based)
   │  ├─ components/
   │  ├─ styles/       # design tokens
   │  ├─ worker/       # scheduled jobs
   │  └─ server.cloudflare.ts # server entry
   ├─ e2e/             # Playwright
   └─ scripts/         # Wrangler config rendering, data of the map, places and addresses
infra/                # cloudflare (Pulumi)
scripts/              # checks over the whole repo
docs/                 # implementation patterns, runtime and storage
spec/                 # the design
```

The rules are in [`AGENTS.md`](AGENTS.md); the patterns in [`docs/backend_implementation_example.md`](docs/backend_implementation_example.md) and [`docs/frontend_implementation_example.md`](docs/frontend_implementation_example.md).

## Runtime

Cloudflare Workers + D1. One Worker serves HTTP and runs the crons.

- Releasing it for the first time, and operating it: [`docs/runtime_cloudflare.md`](docs/runtime_cloudflare.md)
- The Meta app, for the sign-in of owners and the profiles: [`docs/meta_app.md`](docs/meta_app.md)
- D1's limits and the unit of work: [`docs/storage_design.md`](docs/storage_design.md)

## Requirements

- [mise](https://mise.jdx.dev/getting-started.html), activated in the shell. `mise.toml` has the versions of Node.js, the tools for a release and the language servers, and `package.json` the version of pnpm
- To deploy, a Cloudflare account. [The release procedure](docs/runtime_cloudflare.md#はじめて公開する) tells the rest

## Quick Start

Everything runs locally; no Cloudflare account is needed.

```bash
mise trust && mise install # Node.js, pnpm and the other tools
pnpm install
pnpm db:migrate            # apply the migrations to the local D1
pnpm db:seed               # optional: made-up stores
pnpm dev                   # vite dev (workerd) on http://localhost:3000
```

For a production build:

```bash
pnpm build
pnpm start
```

## Development commands

```bash
pnpm dev                         # vite dev (Cloudflare / workerd)
pnpm build
pnpm start                       # wrangler dev over the build output

pnpm typecheck                   # tsc (TypeScript 7 native compiler)
pnpm lint                        # Biome lint
pnpm lint:fix                    # Biome check --write
pnpm format                      # Biome format --write
pnpm format:check

pnpm test                        # unit + integration
pnpm test:unit                   # Vitest (unit)
pnpm test:integration            # integration suite
pnpm test:e2e                    # Playwright (Chromium, Cloudflare D1)
pnpm test:mutation               # Stryker, over the domain
pnpm check:testcases             # IDs of spec/testcases against the names of the tests
```

Recommended routine after changes:

```bash
pnpm typecheck && pnpm lint:fix && pnpm format
```

## Database migrations

The migrations are in `packages/core/src/adapters/d1/migrations/` and are committed. After a change of `schema.ts`:

```bash
pnpm db:generate --name=<what_changes> # write the next migration, to be reviewed and committed
pnpm db:migrate                        # apply it to the local D1
```

For per-stage D1 migration management, see [`docs/runtime_cloudflare.md`](docs/runtime_cloudflare.md).

## License

Undecided (private).
