# Runtime: Cloudflare Workers (D1, R2)

`pnpm dev` / `pnpm build` / `pnpm start` alias to the `:cf` variants. One Worker serves HTTP and runs the crons, over one D1 database and two R2 buckets, one for images and one for the map. See [`storage_design.md`](./storage_design.md) for D1's limits and the unit of work.

## Table of contents

- [Quick start](#quick-start)
- [The Worker](#the-worker)
- [Wrangler config layout](#wrangler-config-layout)
- [One-time Cloudflare resource creation](#one-time-cloudflare-resource-creation)
- [Secrets and vars](#secrets-and-vars)
- [Sign-in of store owners](#sign-in-of-store-owners)
- [Login mails](#login-mails)
- [Deployment](#deployment)
- [D1 migrations](#d1-migrations)
- [Map, locations and places](#map-locations-and-places)
- [Preview images](#preview-images)
- [Rate limits](#rate-limits)
- [Scheduled jobs](#scheduled-jobs)
- [Granting the admin role](#granting-the-admin-role)

## Quick start

```bash
pnpm install
pnpm db:migrate                        # apply the migrations to the local D1
pnpm db:seed                           # optional: made-up stores, see below
pnpm dev                               # vite dev backed by workerd, http://localhost:3000
```

For a production build, run locally:

```bash
pnpm build
pnpm start                             # wrangler dev over the build output
```

`dev` and `start` share the local D1 and R2 state under `apps/web/.wrangler/`.

`pnpm db:seed` fills that state with the stores of `apps/web/seed/stores.ts`: listed ones, a closed, a withdrawn, a draft and a merged one around (35.0089, 135.7663), and more than the nearby screen shows around (35.6595, 139.7005). Around (34.6901, 135.1955) are the stores that wait for an admin, with open reports, and `admin@example.jp` is the admin who can [work on them](#granting-the-admin-role). It also puts a made-up map of the streets around those stores and a few locations, places and addresses to search for (`seed/locations.csv`, `seed/places.jsonl`, `seed/addresses.csv`). It works on local files only, and can be run again. Set the location of the browser there to see them.

The tables check their rows when they are read, so rows from before a migration that adds a column can be invalid. Start over with `rm -rf apps/web/.wrangler/state`, then migrate and seed.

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

Each stage file is rendered from its `.tpl` and suffixes every Cloudflare resource name (Worker, D1 database, R2 bucket) so the stages never collide inside one account. `[triggers] crons` of each config lists exactly the crons of `SCHEDULE`; `wranglerConfig.test.ts` checks it.

`pnpm cf:types` (re)generates `worker-configuration.d.ts` from `wrangler.toml`; it also runs on `postinstall` and before `pnpm dev`.

## One-time Cloudflare resource creation

The D1 databases and the R2 buckets are provisioned by the `@repo/infra-cloudflare` Pulumi package. Update the matching `infra/cloudflare/pulumi/resources/Pulumi.<stage>.yaml`, authenticate the Pulumi and Cloudflare CLIs, then create the persistent resources:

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

`LINK_PROFILE_SOURCE` says where the name, the bio and the icon of an Instagram account come from. The deployed configs set `instagram`, which asks the Business Discovery of the [Instagram API with Facebook Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/business-discovery). It needs two secrets, and every request fails without them:

| Secret                   | Value                                                                                                                                     |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `INSTAGRAM_USER_ID`      | The id of our own professional Instagram account, which asks about the others                                                             |
| `INSTAGRAM_ACCESS_TOKEN` | A token of a system user with `instagram_basic`, `instagram_manage_insights` and `pages_read_engagement` for the Page of that account |

The local config sets `sample`, which knows only the made-up accounts of `packages/core/src/adapters/sample/linkProfileSource.ts`. A Worker whose `APP_URL` is not local refuses it. `none` asks no service and needs no secret: a store saved by the URL of an account then waits for an admin to complete it.

`pnpm test:unit` checks the adapter against a stub of the API. With credentials, it checks the real one as well:

```bash
INSTAGRAM_USER_ID=… INSTAGRAM_ACCESS_TOKEN=… INSTAGRAM_TEST_ACCOUNT=<a professional account> \
  pnpm vitest run --project unit packages/core/src/adapters/instagram
```

## Sign-in of store owners

`OWNER_IDENTITY_PROVIDER` says who tells that someone runs the Instagram account of a store.

| `OWNER_IDENTITY_PROVIDER` | How an owner signs in                                                                                                                                                         |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `instagram`               | On Instagram, through the [Unified Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started) of our Meta app      |
| `sample`                  | On `/dev/instagram`, a page that stands in for the one of Instagram and offers every way it can end. Local only                                                               |
| `none`                    | Nobody can. The screen tells that Instagram is not available. For a deployment before the Meta app exists                                                                      |

`instagram` needs the secrets `META_APP_ID`, `META_APP_SECRET` and `META_LOGIN_CONFIG_ID`, and every request fails without them. [meta_app.md](./meta_app.md) tells how to get them. The service sends the owner back to `/owner/callback` of `APP_URL`, which has to be among the redirect URLs of the app.

The Worker keeps no token of the service. It keeps its own session of the owner for 12 hours, in the cookie `__Host-wynd-owner`. A sign-in that fails is logged as `An owner could not sign in with Instagram`, never with the code, the token or the URL. When an owner shares several accounts at once, nobody is signed in, because the Worker can't tell which one is meant.

A photo reaches the Worker as a body of at most 10 MiB and a little more. Anything larger is answered with 413 before it is read.

## Login mails

`MAILER` says what sends the login links.

| `MAILER`     | What happens to a mail                                                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `cloudflare` | [Cloudflare Email Service](https://developers.cloudflare.com/email-service/) sends it from `MAIL_FROM`, through the `EMAIL` binding         |
| `sample`     | The Worker keeps it in memory. `GET /dev/mails?to=<address>` returns the mails to an address. Mails to `unavailable@example.com` fail. Local only |

Before the first deployment, set up the domain of `MAIL_FROM` for Email Sending in the Cloudflare dashboard. Its DNS has to be on Cloudflare. Without the Workers Paid plan, mails reach only the verified addresses of the account. `allowed_sender_addresses` of the binding names the same address as `MAIL_FROM`.

A mail that fails is logged as `Sending a login link failed` with the error code of the service, and never with the address or the link.

`pnpm test:integration` checks the adapter against the binding of Miniflare, which sends nothing. With credentials, a test sends one real mail to `MAIL_TEST_TO`, through a [remote binding](https://developers.cloudflare.com/email-service/local-development/sending/):

```bash
CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… MAIL_TEST_FROM=<an address of the set-up domain> MAIL_TEST_TO=<your own address> \
  pnpm vitest run --project unit packages/core/src/adapters/cloudflare/__tests__/mailer.live.test.ts
```

`/login` completes a login with a POST from the page, so a mail scanner that only fetches the link leaves it usable.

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
pnpm db:execute:local --file=/abs/path.sql       # run SQL against the local D1
pnpm db:execute:staging --file=/abs/path.sql     # against staging
pnpm db:execute:production --file=/abs/path.sql  # against production
```

`db:execute` passes its options to `wrangler d1 execute`, so `--command "<SQL>"` works too. A relative path starts from `apps/web`.

## Map, locations and places

All are data that a deployment needs and the repository does not hold.

The map is one PMTiles archive with the layers of the [Protomaps basemap](https://docs.protomaps.com/basemaps/layers), under the key `map.pmtiles` of the `MAP` bucket. The app serves it in ranges at `/map/tiles.pmtiles`, and shows the `attribution` of its metadata on the map. Extract Japan from a build of Protomaps, then upload it with any S3 client, since it is over the size that `wrangler r2 object put` takes:

```bash
pmtiles extract https://build.protomaps.com/<date>.pmtiles map.pmtiles --bbox=122.9,24.0,146.0,45.6
```

The locations are areas and stations, in a CSV with the header `kind,label,reading,lat,lng`. `kind` is `area` or `station`, and `reading` is in kana or empty. Loading them replaces all earlier ones:

```bash
node apps/web/scripts/locations.ts data.csv > /tmp/locations.sql
pnpm db:execute:staging --file=/tmp/locations.sql
```

The places are the stores that a save by URL can find an address and a category for, and that a survey of an area finds. They are lines of JSON such as `{"id":"…","name":"Cafe Luna","address":"東京都渋谷区神南1-1-1","lat":35.664,"lng":139.699,"type":"cafe","links":["https://cafe-luna.example"]}`. `type` is a category of [Overture Maps](https://docs.overturemaps.org/guides/places/) or `null`, and the store keeps `id` as its reference to the place. Loading them replaces all earlier ones:

```bash
node apps/web/scripts/places.ts data.jsonl > /tmp/places.sql
pnpm db:execute:staging --file=/tmp/places.sql
```

The addresses are what an address that is typed for a store is located by. They also name the area of a survey (`/admin/surveys`), which is shown as a point where no address is within 1 km. They are a CSV with the header `address,lat,lng`, where `address` starts with the prefecture and goes down to a block or finer, made from the [Address Base Registry](https://www.digital.go.jp/policies/base_registry_address). An address with a finer end gets the location of the block that it is in. Without this data no address can be located, so neither an admin nor a save can register a store by its address. Loading them replaces all earlier ones:

```bash
node apps/web/scripts/addresses.ts data.csv > /tmp/addresses.sql
pnpm db:execute:staging --file=/tmp/addresses.sql
```

## Preview images

`/og/{storeId}/{revision}` draws the image that messengers show for a link to a store (`packages/core/src/adapters/preview/`): an SVG over the streets of `map.pmtiles`, turned into a PNG by resvg. The image is kept for good only under the current revision of the store, and 5 minutes under any other. It fails with 500, and is not kept, when the map or the font cannot be read, or when the map does not cover the store.

- **Font**: `apps/web/vite/previewFonts.ts` writes the parts of the fonts (`FAMILIES` of `fontParts.ts`: Noto Sans for Japanese, Chinese, Korean, Thai, and Latin, Greek and Cyrillic letters) to `apps/web/public/preview-fonts/` for `dev` and `build`, and they are deployed with the static files, about 310 files of 22 MB. An image reads the parts that its characters need through the `ASSETS` binding. A character of another script, such as Arabic, is an empty box. An emoji is left out, or a box where the name has nothing else.
- **CPU**: an image takes about 200 ms, more than the 10 ms of the Workers Free plan.
- **Size**: the two WebAssembly modules (resvg, and a decoder for photos in WebP) make up about half of the Worker. `pnpm --filter @repo/web exec wrangler deploy --dry-run` after a build shows the total, which may be 10 MB compressed on the paid plan.

## Rate limits

`GUEST_LIMITER` limits how many guests one IP address starts, and `INTAKE_LIMITER` how many stores it saves by URL and how many owners it signs in, together. `LOGIN_LIMITER` limits how many login links it asks for, and `LOGIN_EMAIL_LIMITER` how many one email gets. `REPORT_LIMITER` limits how many errors of stores one IP address reports. They are set by the `[[ratelimits]]` of each config. Cloudflare counts per location, so it holds back a flood and is no exact limit. A `namespace_id` is shared by the Workers of an account: give each stage its own.

## Scheduled jobs

A job is an entry of `SCHEDULE` in `apps/web/app/worker/cloudflare/handlers.ts`, under its cron expression. To add one:

1. Add `{ name, run }` to the cron in `SCHEDULE`. `run` receives the container.
2. Add the cron to `[triggers] crons` in `wrangler.toml` and both `.tpl` files.

The jobs of a cron run one after another, and one that fails is logged and does not stop the next. The invocation then fails, which shows in the Worker's cron events. Cloudflare does not repeat a failed invocation, so a job has to pick up at its next run what an earlier one left.

| Cron | Job | What one run takes on |
| --- | --- | --- |
| every minute | `runSurveySteps` | One page of 20 places of each running survey, up to 10 surveys, and none that starts after a minute. A page writes its stores and the progress of the survey in one unit of work. Runs may overlap: only the first one on a page writes. |
| every hour | `cleanUpImages` | Every image that is a day old, 500 per query, and up to 500 deletions |
| every hour | `cleanUpAccountTokens` | Up to 50,000 expired owner sessions and as many used or expired login links |

What is over a portion is left to the next run. A run of `runSurveySteps` with 10 full pages takes about 1,500 queries of D1, which needs the Workers Paid plan.

Local crons do not fire on their own. Trigger them against the running `pnpm dev` / `pnpm start`:

```bash
curl "http://localhost:3000/cdn-cgi/local/scheduled?cron=<url-encoded cron>"
```

## Granting the admin role

The app has no screen for it. The person signs in once, and then:

```bash
pnpm db:execute:production --command "UPDATE users SET role = 'admin' WHERE email = '<address in lower case>'"
```

`role = 'member'` takes the role away. It applies from the next request, since each one reads the role. `pnpm db:execute:staging` and `pnpm db:execute:local` do the same for the other databases.

An admin works at `/admin`: the listings that wait, the open reports, the search and the adding of a store by its URL. No screen links to it. Everyone else gets "Admin access required" there, and the server refuses their requests.

`pnpm db:seed` makes an admin, `admin@example.jp`. To use it locally, ask for a login link for that address, and open the link at `/dev/mails`.
