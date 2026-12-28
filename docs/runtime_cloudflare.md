# Runtime: Cloudflare Workers (D1)

`pnpm dev` / `pnpm build` / `pnpm start` alias to the `:cf` variants. One Worker serves HTTP and runs the crons, over one D1 database. See [`storage_design.md`](./storage_design.md) for D1's limits and the unit of work.

## Table of contents

- [Quick start](#quick-start)
- [The Worker](#the-worker)
- [Wrangler config layout](#wrangler-config-layout)
- [One-time Cloudflare resource creation](#one-time-cloudflare-resource-creation)
- [Secrets and vars](#secrets-and-vars)
- [Deployment](#deployment)
- [D1 migrations](#d1-migrations)
- [Scheduled jobs](#scheduled-jobs)
- [Granting the admin role](#granting-the-admin-role)

## Quick start

```bash
pnpm install
pnpm db:migrate                        # apply the migrations to the local D1
pnpm dev                               # vite dev backed by workerd, http://localhost:3000
```

For a production build, run locally:

```bash
pnpm build
pnpm start                             # wrangler dev over the build output
```

`dev` and `start` share the local D1 state under `apps/web/.wrangler/`.

Secrets for local dev go in `apps/web/.dev.vars` (copy `apps/web/.dev.vars.example`), mirroring `wrangler secret put` in production. Without that file, wrangler reads `apps/web/.env` instead, and its values override `[vars]` such as `APP_URL`. Non-secret config belongs in the matching `apps/web/wrangler*.toml` `[vars]`.

## The Worker

`apps/web/app/server.cloudflare.ts` exports both handlers. Each builds a container from the bindings (`createContainer`).

| Handler     | Input | Responsibility                                                        |
| ----------- | ----- | --------------------------------------------------------------------- |
| `fetch`     | HTTP  | TanStack Start                                                        |
| `scheduled` | cron  | Run the jobs of the cron (`apps/web/app/worker/cloudflare/handlers.ts`) |

## Wrangler config layout

| File                                | Purpose                                                                                                        |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `apps/web/wrangler.toml`            | **Local only** — `pnpm dev` / `pnpm build` discover it via `@cloudflare/vite-plugin`. Do not deploy from it.    |
| `apps/web/wrangler.staging.toml`    | Generated staging config (`pnpm cf:render:staging`).                                                           |
| `apps/web/wrangler.production.toml` | Generated production config (`pnpm cf:render:production`).                                                     |

Each stage file is rendered from its `.tpl` and suffixes every Cloudflare resource name (Worker, D1 database) so the stages never collide inside one account. `[triggers] crons` of each config lists exactly the crons of `SCHEDULE`; `wranglerConfig.test.ts` checks it.

`pnpm cf:types` (re)generates `worker-configuration.d.ts` from `wrangler.toml`; it also runs on `postinstall` and before `pnpm dev`.

## One-time Cloudflare resource creation

The D1 databases are provisioned by the `@repo/infra-cloudflare` Pulumi package. Update the matching `infra/cloudflare/pulumi/resources/Pulumi.<stage>.yaml`, authenticate the Pulumi and Cloudflare CLIs, then create the persistent resources:

```bash
pnpm --filter @repo/infra-cloudflare exec pulumi -C resources -s staging up
pnpm --filter @repo/infra-cloudflare exec pulumi -C resources -s production up
```

Render the ignored, stage-specific Wrangler configs from those Pulumi outputs:

```bash
pnpm cf:render:staging
pnpm cf:render:production
```

Rerun the matching render command whenever a persistent-resource output or public URL changes.

## Secrets and vars

Secrets are scoped per `--config`, so set them per stage:

```bash
pnpm --filter @repo/web exec wrangler secret put MY_SECRET --config wrangler.staging.toml
pnpm --filter @repo/web exec wrangler secret put MY_SECRET --config wrangler.production.toml
```

## Deployment

```bash
pnpm deploy:staging:dry                # build and dry run
pnpm deploy:staging

pnpm deploy:production:dry
pnpm deploy:production
```

These name the stage config to the build (`WRANGLER_CONFIG`), and `wrangler deploy` ships the config the build emitted. Passing `--config wrangler.<stage>.toml` to `wrangler deploy` would bundle the sources without the Vite build and fail. The build output is left targeting that stage, so run `pnpm build` again before the next `pnpm start`.

## D1 migrations

The migrations are in `packages/core/src/adapters/d1/migrations/`, committed. To change the schema, edit `packages/core/src/adapters/d1/schema.ts`, run `pnpm db:generate --name=<what_changes>`, review the SQL, and commit both. CI fails when they differ. Never edit a migration that has been deployed.

Apply a migration before you deploy the code that needs it. The code that is still running has to work on the new schema too, so remove a column only in a later release than the last code that reads it.

```bash
pnpm db:migrate                        # apply to the local D1 (alias of db:apply:local)
pnpm db:apply:staging                  # apply to the staging D1
pnpm db:apply:production               # apply to the production D1
pnpm db:execute:local --file=...       # run an arbitrary SQL file locally
pnpm db:execute:staging --file=...     # run an arbitrary SQL file against staging
pnpm db:execute:production --file=...  # run an arbitrary SQL file against production
```

## Scheduled jobs

A job is an entry of `SCHEDULE` in `apps/web/app/worker/cloudflare/handlers.ts`, under its cron expression. There is none yet. To add one:

1. Add `{ name, run }` to the cron in `SCHEDULE`. `run` receives the container.
2. Add the cron to `[triggers] crons` in `wrangler.toml` and both `.tpl` files.

The jobs of a cron run one after another, and one that fails is logged and does not stop the next. The invocation then fails, which shows in the Worker's cron events. Cloudflare does not repeat a failed invocation, so a job has to pick up at its next run what an earlier one left.

Local crons do not fire on their own. Trigger them against the running `pnpm dev` / `pnpm start`:

```bash
curl "http://localhost:3000/cdn-cgi/local/scheduled?cron=<url-encoded cron>"
```

## Granting the admin role

The app has no screen for it. The person signs in once, and then:

```bash
pnpm --filter @repo/web exec wrangler d1 execute wynd-d1 --local --command "UPDATE users SET role = 'admin' WHERE email = '<address in lower case>'"
```

For a stage, use the database name in `wrangler.<stage>.toml`, `--remote` and `--config wrangler.<stage>.toml`. `role = 'member'` takes the role away.
