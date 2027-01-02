# Runtime: Cloudflare Workers (D1, R2)

One Worker serves HTTP and runs the crons, over one D1 database and two R2 buckets, one for images and one for the map. See [`storage_design.md`](./storage_design.md) for D1's limits and the unit of work.

- [Quick start](#quick-start): on a local machine
- [はじめて公開する](#はじめて公開する): the first release, in order, in Japanese
- [公開した後](#公開した後): updates, new data and rollback, in Japanese
- [Reference](#the-worker): what each part does

## Quick start

```bash
mise trust && mise install             # Node.js, pnpm and the other tools of mise.toml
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

## はじめて公開する

上から順に進める。コマンドはすべてリポジトリの一番上で打つ。`production` を `staging` に替えると、ステージング（`wynd-staging.maku-ja.com`）が同じ手順でできる。

最初の公開では、Metaのアプリを使わない。URLから追加した店は管理者が情報を入れて登録し、店の人の本人確認は「Instagramにつながらない」と出る。アプリができたら[Metaのアプリを用意する](./meta_app.md)へ進む。

### 1. 道具をそろえる

[mise](https://mise.jdx.dev/getting-started.html)を入れ、シェルで有効にする。下の道具は、`mise install` が決まった版でそろえる。版は `mise.toml` に、pnpmだけは `package.json` の `packageManager` にある。

| 道具 | 使う所 |
| --- | --- |
| Node.js、pnpm | すべて |
| [Pulumi CLI](https://www.pulumi.com/docs/iac/) | D1・R2・ドメインを作る |
| [DuckDB CLI](https://duckdb.org/docs/) | 住所・地名・店のデータを取り出す |
| [pmtiles CLI](https://docs.protomaps.com/pmtiles/cli) | 地図を切り出す |
| [rclone](https://rclone.org/docs/) | 地図をR2に上げる |

Cloudflareのアカウントには、Workersの有料プラン、R2の契約、ドメイン `maku-ja.com` が要る。空きディスクは20 GBほど見ておく。

```bash
mise trust && mise install
pnpm install
pnpm --filter @repo/web exec wrangler login
pnpm --filter @repo/web exec wrangler whoami   # アカウントIDを控える
```

### 2. D1とR2を作る

1. `infra/cloudflare/pulumi/resources/Pulumi.production.yaml` の `REPLACE_WITH_CF_ACCOUNT_ID` を、控えたアカウントIDに替えてコミットする。IDは秘密ではない
2. Cloudflareの[APIトークン](https://dash.cloudflare.com/profile/api-tokens)を作る。権限は次のとおり

   | 範囲 | 権限 |
   | --- | --- |
   | アカウント | D1: 編集、Workers R2 Storage: 編集、Workers スクリプト: 編集 |
   | ゾーン `maku-ja.com` | ゾーン: 読み取り、DNS: 編集、Workers ルート: 編集 |

3. 作る

   ```bash
   pulumi login
   export CLOUDFLARE_API_TOKEN=…
   pnpm --filter @repo/infra-cloudflare exec pulumi -C resources stack init production
   pnpm --filter @repo/infra-cloudflare exec pulumi -C resources -s production preview
   pnpm --filter @repo/infra-cloudflare exec pulumi -C resources -s production up
   ```

   `preview` に出るのは、D1が1つとR2のバケットが2つ（`wynd-production-images` と `wynd-production-map`）。ドメインの設定には触れない。D1は `up` を打った場所の近くにできる

4. 設定ファイルを書き出す。`apps/web/wrangler.production.toml` ができる。gitには入らない

   ```bash
   pnpm cf:render:production
   unset CLOUDFLARE_API_TOKEN
   ```

`unset` を忘れると、この後の `wrangler` もこのトークンを使い、権限が足りずに失敗する。

`pulumi login` は状態をPulumi Cloudに置く。`pulumi login --local` にすると手元に置けるが、その場合は `~/.pulumi` を失わないようにし、`Pulumi.production.yaml` に足される `encryptionsalt` もコミットする。

### 3. メールの送信元を用意する

ログイン用のリンクは `noreply@maku-ja.com` から送る。

> [!WARNING]
> `maku-ja.com` にDMARCのレコードが無いと、次の操作で `v=DMARC1; p=reject;` が足される。このドメインからほかのサービスでもメールを送っていて、SPFやDKIMが整っていないと、そのメールが届かなくなる。当てはまるなら、先に `_dmarc.maku-ja.com` に `v=DMARC1; p=none;` のTXTレコードを作っておく。すでにあるDMARCは変わらない。

1. Cloudflareの管理画面で「Compute」「Email Service」「Email Sending」を開く
2. 「Onboard Domain」で `maku-ja.com` を選び、足されるDNSのレコードを見てから「Done」を押す。足されるのは `cf-bounce` の下のMX・SPFとDKIMで、今あるメールの受信は変わらない（[文書](https://developers.cloudflare.com/email-service/configuration/domains/)）
3. 状態が有効になるのを待つ。ふつうは5〜15分、最長で24時間

新しいアカウントには1日に送れる数の上限があり、使ううちに上がる。料金は月3,000通まで有料プランに含まれ、その後は1,000通ごとに$0.35。

### 4. 表を作る

```bash
pnpm db:apply:production
```

### 5. 住所・地名・店のデータを入れる

住所が無いと、住所から場所を決められず、店を登録できない。地名と駅は検索に、店は自動調査とURLからの追加に使う。3つとも[Overture Maps](https://docs.overturemaps.org/)から取り出す。

1. [リリースの一覧](https://docs.overturemaps.org/release-calendar/)で新しい版の名前を見て、取り出す。古い版はなくなることがある

   ```bash
   export SQL="$PWD/apps/web/scripts/overture"
   export RELEASE=2026-12-16.0
   mkdir -p /tmp/wynd-data && cd /tmp/wynd-data
   for name in addresses places locations; do
     duckdb -c "INSTALL httpfs; LOAD httpfs; SET s3_region = 'us-west-2'; SET VARIABLE release = '$RELEASE'" \
       -c ".read $SQL/source.sql" -c ".read $SQL/$name.sql"
   done
   cd -
   ```

2. SQLにする。住所の書き方をそろえた形も、ここで一緒に書き込む。`packages/core/src/lib/searchText.ts`の`toSearchText`は3つのどれにも使われるので、その結果が変わる版では3つとも入れ直す。そろえ方（`packages/core/src/adapters/d1/placeText.ts`）の結果が変わる版を公開するときは、`addresses`と`places`のSQLを作り直して入れ直す。古い形のままの行は、住所から見つからない。`locations`の列か、値の作り方（`packages/core/src/adapters/d1/`の`locationData.ts`と`locationText.ts`）を変えた版を公開するときは、公開した後に`locations`を取り出し直して入れ直す。それまでは、候補に、それがどこにあるかが出ず、どこを選んでも半径1kmの範囲になる

   ```bash
   node apps/web/scripts/dataSql.ts addresses /tmp/wynd-data/addresses.csv > /tmp/wynd-data/addresses.sql
   node apps/web/scripts/dataSql.ts places /tmp/wynd-data/places.jsonl > /tmp/wynd-data/places.sql
   node apps/web/scripts/dataSql.ts locations /tmp/wynd-data/locations.csv > /tmp/wynd-data/locations.sql
   ```

3. 小さいものから入れる。入れているあいだ、D1はほかの問い合わせに答えない。途中で失敗すると元の状態に戻るので、もう一度打てばよい

   ```bash
   pnpm db:execute:production --file=/tmp/wynd-data/locations.sql
   pnpm db:execute:production --file=/tmp/wynd-data/places.sql
   pnpm db:execute:production --file=/tmp/wynd-data/addresses.sql
   ```

4. 数を確かめる。下の表と大きく違わなければよい

   ```bash
   pnpm db:execute:production --command "SELECT (SELECT count(*) FROM addresses) AS addresses, (SELECT count(*) FROM places) AS places, (SELECT count(*) FROM locations) AS locations"
   ```

2026-12-16.0の日本全体を手元で量った値:

| データ | 行 | SQL | D1での大きさ | 書き込む行（索引を含む） |
| --- | --- | --- | --- | --- |
| `addresses` | 16,422,529 | 1.70 GB | 2.57 GB | 約4,900万 |
| `places` | 1,315,335 | 391 MB | 0.63 GB | 約660万 |
| `locations` | 139,475 | 89 MB | 0.10 GB | 約40万 |
| 合計 | 約1,790万 | 2.1 GB | 約3.3 GB | 約5,600万 |

D1の上限は、1つのデータベースが10 GB、取り込むファイルが5 GB、1つの文が100 kB。どれにも収まる。有料プランには月5,000万行の書き込みと5 GBの保存が含まれるので、最初の取り込みの超過は$6ほど。同じ月に入れ直すと、古い行を消す分も数えて$60〜110かかる。取り込みが終わると、数えられた行数（`rows written`）が出る。本物のD1にこの大きさを入れることは、まだ試していない。

### 6. 地図を入れる

1. [Protomapsのビルドの一覧](https://maps.protomaps.com/builds/)から新しい日付を選び、日本を切り出す。続けて、地図に出す出典を入れる

   ```bash
   cd /tmp/wynd-data
   pmtiles extract https://build.protomaps.com/<日付>.pmtiles map.pmtiles --bbox=122.9,24.0,146.0,45.6
   pmtiles show map.pmtiles --metadata > metadata.json
   cd -
   node apps/web/scripts/mapMetadata.ts /tmp/wynd-data/metadata.json > /tmp/wynd-data/credited.json
   pmtiles edit /tmp/wynd-data/map.pmtiles --metadata=/tmp/wynd-data/credited.json
   pmtiles verify /tmp/wynd-data/map.pmtiles
   ```

2. 管理画面の「R2」「Manage API Tokens」で、`wynd-production-map` に書き込めるトークンを作り、上げる。`wrangler` では大きすぎて上げられない

   ```bash
   export RCLONE_S3_PROVIDER=Cloudflare RCLONE_S3_NO_CHECK_BUCKET=true
   export RCLONE_S3_ENDPOINT=https://<アカウントID>.r2.cloudflarestorage.com
   export RCLONE_S3_ACCESS_KEY_ID=… RCLONE_S3_SECRET_ACCESS_KEY=…
   rclone copyto --progress /tmp/wynd-data/map.pmtiles :s3:wynd-production-map/map.pmtiles
   ```

地図と店の出典は、地図とプレビュー画像の隅、そこからリンクする `/licenses.txt`（`apps/web/public/licenses.txt`）に出る。データの元を変えたら、このファイルも直す。

### 7. デプロイする

先に、プライバシーポリシー（`apps/web/app/components/privacy/PrivacyPolicy/index.tsx`）を仕上げてコミットする。本文はステージングと共用なので、入れるのは本番の値だけにし、ステージングを作るときは飛ばす。

- 第7条の終わりに、手順2で作ったD1の地域を書き足す。地域は `pnpm --filter @repo/web exec wrangler d1 info wynd-production-d1` か、CloudflareのダッシュボードのD1の画面で見る。米国以外の国も保存先の候補になるなら、その国の個人情報保護の制度を確かめ、第8条の終わりの文も直す
- 本文の終わりに、手順8でドメインをつなぐ日を制定日として書き足す。日がずれたら、つなぐ前に直して出し直す

```bash
pnpm deploy:production:dry   # ビルドして、つながる先の一覧を見る。何も変えない
pnpm deploy:production
```

一覧の `DB`・`IMAGES`・`MAP` が `wynd-production-…` で、`APP_URL` が `https://wynd.maku-ja.com` になっていることを見る。この時点では、まだ外から開けない。

最初の公開で入れる秘密の値は無い。

### 8. ドメインをつなぐ

```bash
export CLOUDFLARE_API_TOKEN=…          # 手順2のトークン
pnpm --filter @repo/infra-cloudflare exec pulumi -C routes stack init production
pnpm --filter @repo/infra-cloudflare exec pulumi -C routes -s production preview
pnpm --filter @repo/infra-cloudflare exec pulumi -C routes -s production up
unset CLOUDFLARE_API_TOKEN
```

`wynd.maku-ja.com` のDNSのレコードと証明書もここでできる。同じ名前のレコードがすでにあると失敗する。使っていないものなら先に消す。

### 9. 自分を管理者にする

1. `https://wynd.maku-ja.com/account` で自分のアドレスを入れ、届いたリンクからログインする
2. 役割を付ける。アドレスは小文字で書く

   ```bash
   pnpm db:execute:production --command "UPDATE users SET role = 'admin' WHERE email = '<アドレス>'"
   ```

3. `https://wynd.maku-ja.com/admin` を開く。画面のどこからもリンクしていない

### 10. 確かめる

| すること | 見えるもの |
| --- | --- |
| `/` を開く | 地図と、下の端の出典 |
| 出典の「Overture Mapsほか」を押す | 出典の一覧 |
| `/privacy` を開く | プライバシーポリシー。本番では、第7条の保存先の地域と、終わりの制定日が入っていること |
| 「渋谷」で検索する | 地名、区、駅 |
| `/account` でログインする | `noreply@maku-ja.com` からのメール。迷惑メールに入っていないこと |
| `/admin/surveys` で250 mの調査を始める | 1分ごとに進み、店が確認待ちに並ぶ |
| 店を1つ登録し、そのURLをチャットに貼る | 地図の入ったプレビュー画像 |

うまくいかないときは、開いたままでログを見る。

```bash
pnpm --filter @repo/web exec wrangler tail --config wrangler.production.toml
```

`The Worker is not set up: …` は設定の不足で、足りないものの名前が並ぶ。ひな形（`apps/web/wrangler.production.toml.tpl`）を直し、`pnpm cf:render:production` からやり直す。

## 公開した後

### 新しい版を出す

```bash
pnpm db:apply:production     # 移行があるとき。必ずデプロイより先
pnpm deploy:production
```

`apps/web/wrangler.production.toml` が手元に無いか、ひな形が変わったときは、先に `pnpm cf:render:production` を打つ。

### 元に戻す

コードは、1つ前の版に戻せる。D1とR2の中身は戻らない。

```bash
pnpm --filter @repo/web exec wrangler deployments list --config wrangler.production.toml
pnpm --filter @repo/web exec wrangler rollback --config wrangler.production.toml
```

移行は戻さない。1つ前のコードが新しい表でも動くように移行を書く（[D1 migrations](#d1-migrations)）。

D1は、30日前までの好きな時点に戻せる。**戻した時点より後の保存や登録はすべて消える。** データを壊したときだけ使う。

```bash
pnpm --filter @repo/web exec wrangler d1 time-travel info DB --config wrangler.production.toml --timestamp=2027-01-01T00:00:00+09:00
pnpm --filter @repo/web exec wrangler d1 time-travel restore DB --config wrangler.production.toml --timestamp=2027-01-01T00:00:00+09:00
```

戻した直後に出る1つ前のブックマークを `--bookmark` に渡すと、戻したこと自体を取り消せる。

公開をやめるときは、`pulumi -C routes -s production destroy` でドメインだけを外す。データは残る。D1と画像のバケットは、Pulumiが消すのを断る（`protect`）。

### データを新しくする

手順5・6をもう一度行う。SQLは表の行を全部消してから入れるので、古い行は残らない。取り込みのあいだはアプリも答えられない。利用の少ない時間に行い、費用がかさむ `addresses` は年に1回ほどにする。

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

Each stage file is rendered from its `.tpl` and names every Cloudflare resource after its stage (`wynd-production-d1`), so the stages never collide inside one account.

`deployConfig.test.ts` runs the Pulumi programs with mocks, renders the templates with their outputs, and fails when a config has a binding, a variable, a secret or a cron too few or too many. What the Worker reads is `ServerEnv` in `packages/core/src/application/di/serverEnv.ts`. To add a setting, add it there and to `DECLARED_AS`, then to `wrangler.toml` and both `.tpl` files. A Worker that lacks a setting, or that has a `sample` service at a URL that is not local, answers every request with 500 and logs `The Worker is not set up: …` with the names of all that is wrong.

`pnpm cf:types` (re)generates `worker-configuration.d.ts` from `wrangler.toml`; it also runs on `postinstall` and before `pnpm dev`.

## Pulumi stacks

| Stack | What it makes |
| --- | --- |
| `infra/cloudflare/pulumi/resources` | The D1 database and the R2 buckets. Its outputs fill the templates |
| `infra/cloudflare/pulumi/routes` | The custom domain of the Worker. It reads the outputs of `resources` and needs no config. The Worker has to be deployed first |

The zone `maku-ja.com` is looked up, not owned, because it serves other things too. Rerun `pnpm cf:render:<stage>` whenever an output changes.

## Secrets and vars

Secrets are scoped per `--config`, so set them per stage:

```bash
pnpm --filter @repo/web exec wrangler secret put MY_SECRET --config wrangler.staging.toml
pnpm --filter @repo/web exec wrangler secret put MY_SECRET --config wrangler.production.toml
```

`LINK_PROFILE_SOURCE` says where the name, the bio and the icon of an Instagram account come from. The deployed configs set `none`, until the Meta app exists. `instagram` asks the Business Discovery of the [Instagram API with Facebook Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/business-discovery). It needs two secrets, and every request fails without them. List them under `[secrets] required` of the template, so that a deployment without them is refused:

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

The domain of `MAIL_FROM` has to be [set up for Email Sending](#3-メールの送信元を用意する), with its DNS on Cloudflare. Without the Workers Paid plan, mails reach only the verified addresses of the account. `allowed_sender_addresses` of the binding names the same address as `MAIL_FROM`.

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
pnpm db:migrate                        # apply to the local D1
pnpm db:apply:staging                  # apply to the staging D1
pnpm db:apply:production               # apply to the production D1
pnpm db:execute:local --file=/abs/path.sql       # run SQL against the local D1
pnpm db:execute:staging --file=/abs/path.sql     # against staging
pnpm db:execute:production --file=/abs/path.sql  # against production
```

`db:execute` passes its options to `wrangler d1 execute`, so `--command "<SQL>"` works too. A relative path starts from `apps/web`.

## Map, locations and places

All are data that a deployment needs and the repository does not hold. [手順5](#5-住所地名店のデータを入れる) and [手順6](#6-地図を入れる) tell how to make and load them. `dataSql.ts` prints the SQL that replaces all rows of one table, so a file can be loaded again at any time. A file with a wrong line or without data is refused before anything is loaded.

| Data | File | Notes |
| --- | --- | --- |
| Map | One PMTiles archive with the layers of the [Protomaps basemap](https://docs.protomaps.com/basemaps/layers), under the key `map.pmtiles` of the `MAP` bucket | Served in ranges at `/map/tiles.pmtiles`. The `attribution` of its metadata is shown on the map and the preview images |
| Locations | CSV with the header `kind,label,reading,area,area_reading,lat,lng,radius` | `kind` is `prefecture`, `municipality`, `area` (a town) or `station`. `area` is what it is in, with a space between the parts, such as `長野県 北佐久郡 軽井沢町`. Where stations of one name are apart in one municipality, the nearest town follows. The readings are in kana or empty, and `area_reading` has those of the parts that are known, with a space between them. `radius` is that of the circle that the nearby screen shows for it, in meters: 80% of the towns of a municipality (within 1 to 30 km) or of a prefecture are in it, where each block (`丁目`) counts as a town because more people live there. The source has no reading for about half of the stations and of the towns. A station is in the municipality of the nearest town, which is the next one for a few at a border |
| Places | Lines of JSON such as `{"id":"…","name":"Cafe Luna","address":"東京都渋谷区神南1-1-1","lat":35.664,"lng":139.699,"type":"food_and_drink/casual_eatery/cafe","links":["https://cafe-luna.example"]}` | The stores that a save by URL can find an address and a category for, and that a survey finds. `type` is the path of the [taxonomy of Overture](https://docs.overturemaps.org/guides/places/) or `null`. A store keeps `id` as its reference to the place |
| Addresses | CSV with the header `address,lat,lng` | What an address that is typed for a store is located by, and what names the area of a survey. `address` starts with the prefecture and goes down to a block or finer. An address with a finer end gets the location of the block that it is in. Numbers in kanji and in digits (`南一条西二丁目3`, `南1条西2-3`), `丁` for `丁目`, and `ケ` and `ヶ` are the same. A floor, a room or a building after the block is left out |

To try real data on a local machine, take a small part of Japan. A whole country is too large for the local D1:

```bash
duckdb -c "INSTALL httpfs; LOAD httpfs; SET s3_region = 'us-west-2'; SET VARIABLE release = '2026-12-16.0'; SET VARIABLE west = 139.68; SET VARIABLE south = 35.64; SET VARIABLE east = 139.73; SET VARIABLE north = 35.69" \
  -c ".read apps/web/scripts/overture/source.sql" -c ".read apps/web/scripts/overture/places.sql"
node apps/web/scripts/dataSql.ts places places.jsonl > places.sql
pnpm db:execute:local --file="$PWD/places.sql"
```

`SET VARIABLE source = '<directory>'` in place of `release` reads a copy of the release.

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
