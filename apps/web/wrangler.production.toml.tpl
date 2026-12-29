# Production deploy config TEMPLATE — rendered to `wrangler.production.toml` by
# `pnpm cf:render:production`, which substitutes `${...}`
# placeholders with outputs from the `cf-resources/production` Pulumi stack.
#
# Source of truth: this `.tpl` file (committed) + Pulumi state.
# The rendered `wrangler.production.toml` is git-ignored — do not edit it
# directly; re-run the render script instead.
#
# === Before first deploy =================================================
#   1. `pulumi -C infra/cloudflare/pulumi/resources -s production up`
#   2. `pnpm cf:render:production`
#   3. `pnpm db:apply:production`
#   4. `pnpm deploy:production`
#   5. `wrangler secret put <NAME> --config wrangler.production.toml` (see "Secrets and vars" of docs/runtime_cloudflare.md)
#   6. `pulumi -C infra/cloudflare/pulumi/routes -s production up`
# =========================================================================
name = "${RESOURCE_PREFIX}"
main = "app/server.cloudflare.ts"
compatibility_date = "2026-05-01"
compatibility_flags = ["nodejs_compat"]

[assets]
directory = "./dist/client"
binding = "ASSETS"

[vars]
APP_URL = "${APP_URL}"
# Needs the secrets INSTAGRAM_USER_ID and INSTAGRAM_ACCESS_TOKEN. "none" asks
# no service, and needs none.
LINK_PROFILE_SOURCE = "instagram"
# Needs the secrets META_APP_ID, META_APP_SECRET and META_LOGIN_CONFIG_ID
# (docs/meta_app.md). "none" lets no owner in, and needs none.
OWNER_IDENTITY_PROVIDER = "instagram"
MAILER = "cloudflare"
# An address of a domain that is set up for Email Service.
MAIL_FROM = "noreply@maku-ja.com"

# Sends the mails with the login links.
[[send_email]]
name = "EMAIL"
allowed_sender_addresses = ["noreply@maku-ja.com"]

[[d1_databases]]
binding = "DB"
database_name = "${D1_DATABASE_NAME}"
database_id = "${D1_DATABASE_ID}"
migrations_dir = "../../packages/core/src/adapters/d1/migrations"

# The icons and photos of stores, served by the app at `/images/{key}`.
[[r2_buckets]]
binding = "IMAGES"
bucket_name = "${R2_IMAGES_BUCKET_NAME}"

# The map of `MapArchive`, served by the app at `/map/tiles.pmtiles`.
[[r2_buckets]]
binding = "MAP"
bucket_name = "${R2_MAP_BUCKET_NAME}"

# How many guests one address may start, so that no one fills the database.
[[ratelimits]]
name = "GUEST_LIMITER"
namespace_id = "1003"
simple = { limit = 30, period = 60 }

# How many stores one address may save by URL, each of which asks other services.
[[ratelimits]]
name = "INTAKE_LIMITER"
namespace_id = "1013"
simple = { limit = 20, period = 60 }

# How many login links one address may ask for, and one email may get, so that
# no one floods a mailbox.
[[ratelimits]]
name = "LOGIN_LIMITER"
namespace_id = "1023"
simple = { limit = 10, period = 60 }

[[ratelimits]]
name = "LOGIN_EMAIL_LIMITER"
namespace_id = "1033"
simple = { limit = 2, period = 60 }

# How many reports one address may send.
[[ratelimits]]
name = "REPORT_LIMITER"
namespace_id = "1043"
simple = { limit = 10, period = 60 }

# Must list exactly the crons of `SCHEDULE` in app/worker/cloudflare/handlers.ts.
[triggers]
crons = ["* * * * *", "0 * * * *"]
