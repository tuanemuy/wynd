# P0 調査

対象は `/home/claude/wynd`（ブランチ `claude/project-thread-8y9o0l`）と `spec/`。リポジトリと `spec/` は変えていない。【実測】は手元で動かした結果、【文書】は公開文書、【未確認】は確かめていないこと。

- UnitOfWork は D1 で spec の契約どおりに作れる【実測】。テンプレートの UoW は使えないので作り直す
- Google の場所検索は spec の保存・地図と規約が両立しない【文書】。場所のデータ元はオーナーが決める
- 外部サービスは、どれも認証情報なしで差し替えのアダプターを使ってローカルで動かせる。本物での確認は認証情報とホストの許可を待つ

## 1. テンプレートの再利用と差分

### 残す・直す・消す

| 扱い | 対象 |
| --- | --- |
| 残す | `lib/error.ts`、`application/errors.ts`、`serializeError`、`errorResponseMiddleware`、clock・logger、`containerStore`、`presentation/*`、`ui/`・Deferred・Skeleton・RoutePendingFallback、`start.ts` の CSRF ミドルウェア、`render-wrangler`、CI、E2E の土台、D1 クライアントと `mapDbError` |
| 直す | DI（コンテナは 1 つ）、`IdGenerator`（`next()`→`newId()`、v7 だけを通す `parse` を外す）、`handlers.ts`（`queue()` を消し `scheduled()` を足す）、`wrangler.toml` と `*.toml.tpl`、Pulumi の resources、`vitest.config.integration.ts`、`playwright.config.ts`、AGENTS.md と docs/ |
| 消す | Todo（domain・application・components・routes・e2e）、outbox、idempotencyStore、relayTrigger、events・buildDecoder、`workers/*`、`domain/common/{event,transactionalRepository,version}`、`D1UnitOfWorkProvider`・`PendingBatch`・`_occ_guard`、`OUTBOX_*`、`EVENTS_QUEUE` と DLQ、`infra/aws`（中身は node_modules だけ） |

wynd にドメインイベントは無いので、キューと outbox は残さない。

`drizzle` の migrations はリポジトリに無く、`pnpm test:integration` が作る。`packages/core/src/adapters/d1/migrations/` をコミットする運用に変える。

### 目標の配置

```
packages/core/src/
  lib/result.ts                      Result<T, E>
  domain/shared/                     ID・GeoPoint・GeoBounds・Circle・OneLineText・Actor・共有ポート
  domain/{store,bookmark,account,report,survey}/   集約・ports/・__tests__/
  application/{store,bookmark,account,report,survey}/<usecase>.ts（+ __tests__/）
  application/di/                    Container の型
  adapters/d1/                       schema・uow・repositories・migrations
  adapters/{r2,placeDirectory,instagram,preview,email,crypto}/
  adapters/fake/                     ローカル・E2E・テスト用。契約は本物と同じ適合テストで守る
apps/web/app/
  routes/                            / ・saves・visits・stores/$storeId・save-url・account・login
                                     owner・owner/callback・admin/{index,stores/$storeId,surveys}
                                     og/$storeId/$revision・images/$key・tiles/$
  components/{map,store,bookmark,account,owner,admin}/
  presentation/                      session・requireAdmin・requireOwner・結果の種類→画面の状態
```

URL の名前は案。spec は画面の URL を決めていない。

### 結果の種類とエラーの対応

| spec | 実装 |
| --- | --- |
| ドメインの振る舞いの失敗、ポートのエラー | `Result<T, E>` を返す。E は判別できる `kind` |
| ユースケースの「結果の種類」 | `{ kind: "Saved", … }` の判別共用体を返す。例外にしない |
| ポートの引数が範囲外、不変条件の破れ | 例外（呼ぶ側の欠陥） |
| D1・R2 の障害 | `SystemError` を投げ、`errorResponseMiddleware` に任せる |
| `UnitOfWork.run` の `Conflict` | 1 つのヘルパーで `{ kind: "Conflict" }` に変える |
| 管理者・店の人でない | presentation の `requireAdmin`・`requireOwner` が Actor を作る。無ければ `ForbiddenError`・`UnauthorizedError` |

server function は結果の種類をデータとして返し、画面が状態に対応させる。AGENTS.md の「`BusinessRuleError` を投げる・Result 型なし」「再試行しない」「書いたものは読めない」は、この対応に書き換える。

### テストケースとテスト

`spec/testcases/` は 631 行、ID の重複なし【実測】（account 32、bookmark 48、ports 387、report 13、store 128、survey 23）。

| 行 | テストの場所 |
| --- | --- |
| ユースケース（244 行） | `application/<domain>/__tests__/<usecase>.integration.test.ts`。実 D1 と、外部ポートの偽物。競合の行（saveStoreByUrl-07・-17、runSurveySteps-08・-10 など）は偽物に差し込み口を持たせて割り込ませる |
| リポジトリ・UoW などのポート | `adapters/d1/__tests__/<port>.integration.test.ts` |
| 外部サービスのポート | 契約の関数 `describeXxxContract(make)` を 1 つ書き、偽物と本物（スタブの HTTP サーバーにつなぐ）の両方で回す |
| ドメインの規則 | 行は無い。`domain/**/__tests__` に単体テストを足す |

テスト名は `TC-… 期待の要約`。spec の ID とテスト名を突き合わせるスクリプトを P1 で足し、最後のフェーズから CI で必須にする。

## 2. D1 の UnitOfWork

### 判定

成立する【実測】。workerd の実 D1 で、TC-ports-unitOfWork のうち 01〜05・07〜26・30〜32 と、03 と対の 06 が通った（競合の行 16・23・24・30 は 30 回ずつ）。書き込みスキュー、途中の状態の読み、一意な値の受け渡しも確かめた。検証の文を外すと 12 件が落ちるので、テストは欠陥を捕らえている。27〜29 は Survey と Report の表を試作に置いていないため未実施。仕組みは 03・06・18 と同じ。

試作は `/tmp/uow-probe/probe/`（`uow.ts` 174 行、`repos.ts`、`probe.integration.test.ts`）。実行は `cd /tmp/uow-probe && npx vitest run --config vitest.probe.ts`。コミットしない。

### 方式: 読み取り集合の検証

D1 は対話的なトランザクションを持たず、`batch` だけが原子的。そこで次のようにする。

1. スコープ内の書き込みはメモリの overlay に置く
2. 読み取りは 1 文の SQL。触った表を同名の CTE（`main.表` から変更分を除き、overlay の行を足す）で覆うので、自分の書き込みが見え、外からは見えない
3. 読んだ SQL・引数・行をすべて記録する
4. コミットは 1 回の `batch`。記録した読み取りをすべて値で照合し直し、違えば `_uow_guard` の NOT NULL 違反で全体を戻す。続けて `PRAGMA defer_foreign_keys=ON`、表ごとの DELETE、表ごとの INSERT
5. 照合に負けたら `work` を呼び直す。初回を含めて 4 回、間隔はゆらぎ付き。尽きたら `Conflict`

コミットの時点で全読み取りが今も正しいので、その時点で直列に実行したのと同じ結果になる。

```ts
class Scope {
  db: DrizzleD1Database                       // SELECT だけを通す binding の上の drizzle
  put<T extends SQLiteTable>(table: T, value: T["$inferInsert"]): void
  remove(table: SQLiteTable, key: Cell[]): void
  commit(): Promise<boolean>                  // false = 競合
  readsStillHold(): Promise<boolean>          // work が投げたとき、その根拠が今も正しいか
}
unitOfWork<Tx>(raw: D1Database, build: (s: Scope) => Tx): UnitOfWork<Tx>
autoScoped<R>(raw: D1Database, build: (s: Scope) => R): R   // スコープ外の 1 呼び出し = 1 スコープ
```

```sql
-- 読み取り 1 件ごとの検証文（:q は記録した SQL、? は記録した行の JSON と行数）
INSERT INTO _uow_guard(ok) WITH src(c0,…) AS (:q),
  cur(k,c0,…) AS (SELECT row_number() OVER (), * FROM src),
  ex(k,c0,…)  AS (SELECT key + 1, value->>0, … FROM json_each(?))
SELECT NULL WHERE (SELECT count(*) FROM cur) <> ? OR EXISTS (
  SELECT 1 FROM ex LEFT JOIN cur USING (k) WHERE cur.k IS NULL OR NOT (各列が等しい。実数は 1e-9 以内))
```

### 論点ごとの結論

| 論点 | 結論 |
| --- | --- |
| 途中で別の状態を混ぜて読む | 混ざってもコミットで負ける。`work` が例外を投げたときは、読みが今も正しいときだけ投げ直し、違えば呼び直す |
| スコープ外の書き込み | `autoScoped` で同じ仕組みを通す。repository の実装は 1 つ。TC-26 では外の 100 回がすべて成功し、`work` は 1 回 |
| 一意性 | 読んで判定し、読みの検証が守る。DB の UNIQUE も張る。DELETE の後に INSERT するので、2 行の間での値の受け渡しも通る |
| 引数 100 個 | 一覧と書き込みは `json_each(?)` の 1 引数で渡す |
| 外部キー | 遅延検査。`ON DELETE CASCADE` は使わない（overlay から見えない） |
| 文の数 | 触った表ごとに 2 文 + 読み取り数。2,000 件の保存の移動が 1 スコープで約 28 ms、往復 2 回【実測】 |

### 競合と速度【実測、往復 20 ms を模擬】

16 人が別々の店を各 5 回保存すると、読み取り集合は 80 件すべて成功（646 ms）。全体で 1 つの版の行を使う方式は 60 件が `Conflict`、4 人でも 20 件中 6 件が `Conflict` になるので採らない。

### 守ること・限界

- 集約は 1 文で読める形にする。リンクと訪問は行の中の JSON、一意性と検索のための副表（`store_links` など）を足す
- `tx` の呼び出しは順に await する。`Promise.all` で書き込みを並べない
- スコープ内で外の repository に書かない（spec も同じ）。画像のバイト列は D1 に置かない
- JSON の引数は 1 つ 2 MB まで。大きなまとめは分割して渡す（同じ batch 内）
- 読み取りは 2 回実行される。同じ店への同時の書き込みが多いと 4 回で `Conflict` になる
- 読むのは primary だけ。Sessions API の複製は使わない
- 入れ子の検出用の AsyncLocalStorage は、SSR と RSC でモジュールが 2 重になるため `globalThis` の Symbol に置く
- 本物の D1（ネットワーク越し）では未確認。最終フェーズのデプロイ先で 16・23・24・26・30 を回す

D1 の上限【文書】: 引数 100、SQL 100 KB、行 2 MB、1 DB 10 GB、1 呼び出しのクエリ数は有料 10,000・無料 1,000 で batch は 1 件と数える（<https://developers.cloudflare.com/d1/platform/limits/>）。

## 3. 外部サービスのポート

| ポート | 推奨の実装 | 要る設定 | ローカル |
| --- | --- | --- | --- |
| PlaceDirectory | 公開データを入れた別の D1（`PLACES`）を SQL で引く | データの選定と取り込み | 同じアダプターに小さなデータ |
| 地図 | MapLibre GL JS + R2 の PMTiles | R2、出典の表示 | 小さな PMTiles |
| ImageStorage | R2 | R2 | miniflare の R2 |
| PreviewRenderer | SVG + `@resvg/resvg-wasm` | Workers 有料 | 同じ実装 |
| Mailer | Cloudflare Email Service | ドメイン、Workers 有料 | 送ったメールを溜める偽物 |
| OwnerIdentityProvider | Instagram API with Unified Login | Meta アプリ、審査 | 同意画面をまねる偽物 |
| LinkProfileSource | Business Discovery | 自分のプロアカウントのトークン | スタブの HTTP サーバー |

### (a) 場所のデータ

Google Places・Geocoding は使えない【文書】。

- Google 以外の地図と一緒に使えない。緯度経度の保存は最長 30 日、無期限に持てるのは place_id だけ（<https://cloud.google.com/maps-platform/terms/maps-service-terms>、<https://developers.google.com/maps/documentation/places/web-service/policies>）
- spec は店名・住所・位置を期限なく保存し、全利用者に見せ、自分の地図とプレビュー画像に描く
- 「Googleマップで開く」はただの URL なので問題ない

| 候補 | 保存 | 難点 |
| --- | --- | --- |
| Overture Places（CDLA-Permissive-2.0 / Apache-2.0）<https://docs.overturemaps.org/guides/places> | 可 | 日本は約 300 万件あるが、位置の誤りが多いという評価（<https://speakerdeck.com/moritoru/overture-maps-current-state-foss4g-hokkaido-2026-en>） |
| Foursquare OS Places（Apache-2.0）<https://docs.foursquare.com/data-products/docs/access-fsq-os-places> | 可 | 取得にアカウント。日本の品質は【未確認】 |
| Mapbox permanent geocoding <https://docs.mapbox.com/help/ja/dive-deeper/understand-temporary-vs-permanent-geocoding.md> | 可 | 店などの場所は対象外 |
| 国内の有償 API（ゼンリンなど） | 契約しだい | 見積もりが要る |

推奨は、店を Foursquare OS Places か Overture から取り込み、住所の位置は [デジタル庁アドレス・ベース・レジストリ](https://www.digital.go.jp/policies/base_registry_address_tos)（出典の表示が要る）、駅は[国土数値情報 N02](https://nlftp.mlit.go.jp/ksj/gml/meta/N02/N02-25/KS-META-N02-25.xml)（約款は【未確認】）。ポートは変えないので、有償 API に替えるときもアダプターの差し替えで済む。東京の数区で両データを比べてから本番の取り込みを決める。

`nextPageToken` は「件数の位置 + データの版」。版が違えば `DirectoryUnavailable`。

### (b) 地図

- MapLibre GL JS 6.23.1 が、ここの headless Chromium で WebGL の地図を描いて idle になった【実測】。ワーカーは別ファイルなので `setWorkerUrl` で Vite の URL を渡す
- タイルは OpenFreeMap（鍵なし、SLA なし、止まることがある <https://openfreemap.org/tos/>）より、Protomaps の basemap を日本だけ `pmtiles extract` して R2 から Worker で配る形を推す（<https://docs.protomaps.com/deploy/cloudflare>）。プレビュー画像の道路も同じファイルから取れる
- 費用は Workers 有料（月 5 ドル）と R2 の容量。OpenStreetMap の出典表示が要る（ODbL）
- PMTiles を取るホストに届くかは【未確認】。P1 は手で作った小さなタイルで進める

### (c) プレビュー画像

- workerd で 1200×630 の PNG を、道路 400 本 + 日本語 + 写真で約 190〜220 ms で描けた。同じ入力は同じハッシュ【実測】
- PNG・JPEG の写真は描ける。読めないバイト列は写真なしと同じ結果。WebP は resvg-wasm 2.6.2 が黙って無視するので `@jsquash/webp` で復号して渡す（復号まで実測、つないだ描画は未実施）
- 6.2 MB のフォント込みで 9.6 MiB。Worker の上限 64 MiB に収まる【実測】
- CPU 時間が無料枠の 10 ms を超えるので Workers 有料が要る（<https://developers.cloudflare.com/workers/platform/limits/>）
- 10 MiB 以下でも画素数の大きい写真は 128 MB のメモリを超えうる。先頭から寸法を読み、上限を超えたら写真なしとして描く。送る前に端末側でも縮める
- wasm・フォント・タイルの版を固定する。タイルを更新すると画像は変わる
- 道路を読めなかったら例外にして、キャッシュしない
- フォントは SIL OFL の Noto Sans JP を使う。書体はデザインに合わせて決める

### (d) メール

- Cloudflare Email Service の `env.EMAIL.send({ to, from, subject, html, text })`（<https://developers.cloudflare.com/email-service/api/send-emails/workers-api/>）
- 任意の宛先には Workers 有料と、送信ドメインの登録が要る。月 3,000 通まで込み、以後 1,000 通 0.35 ドル（<https://developers.cloudflare.com/email-service/platform/pricing/>）
- 送信の例外はすべて `MailUnavailable`。代わりは Resend
- TC-ports-mailer-02 の「届く」は、偽物では溜めたメールで、本物では自分宛ての 1 通で確かめる

### (e) Instagram

- 新しく作るアプリは Instagram Login を設定できず、Unified Login を使う（<https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/migration-guide>、<https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started>）
- 流れは `www.facebook.com/dialog/oauth`（`client_id`・`config_id`・`redirect_uri`・`state`）→ `graph.facebook.com/v26.0/oauth/access_token` → `/me/assigned_instagram_accounts`
- 要るもの: ビジネスポートフォリオ、`instagram_basic` などを含む設定、ビジネス認証、アプリ審査。審査前はアプリの役割を持つアカウントだけで試せる【未確認】
- Business Discovery は `GET /{自分の IG user id}?fields=business_discovery.username(x){…}`（<https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/business-discovery>）。個人アカウントと無いアカウントのエラーは文書に無く、本物で確かめて `professional: false` に対応させる

### ImageStorage

R2 を推す。10 MiB の画像は D1 の 1 行 2 MB に入らない。キーは「サーバー時刻 + 連番 + 乱数」にして、`list` の順を置いた順にする。型は先頭のバイト列で判定する（TC-26）。配るのは Worker の `/images/{key}`。`putFromUrl` は https だけ、転送回数と読む量に上限を付ける。

### サンドボックスから届くホスト

エージェント用プロキシの README が、届くホストを試して回ることを禁じているので、一覧は作っていない。作業中に分かったのは次だけ。

- 届く: npm のレジストリ
- 403: `www.figma.com`、`workers.cloudflare.com`、`sparrow.cloudflare.com`（wrangler の統計送信。動作に影響なし）

タイル・場所データ・Meta を使うには、オーナーがクラウド環境で許可ドメインを足す（<https://code.claude.com/docs/en/cloud-environments#network-access>）。Figma の画面は Figma の MCP で読む想定。画像の書き出しが届くかは【未確認】。

## 4. ジョブ・セッション・PWA・管理者

- ジョブ: cron は `* * * * *`（runSurveySteps）と `0 * * * *`（cleanUpImages・cleanUpAccountTokens）。`handlers.ts` の `scheduled()` が `controller.cron` で分ける。1 つの失敗でもう 1 つを止めない。手元では `/cdn-cgi/local/scheduled` で起こす
- セッション: 利用者用と店の人用（12 時間）の 2 つの Cookie。HttpOnly・Secure・SameSite=Lax。DB にはトークンのハッシュだけを置く。ブラウザは Cookie を 400 日までしか持たないので、利用者用は開くたびに出し直す
- ゲスト: 最初の保存の直前に `startGuest`
- ログインリンク: 開くと画面が出て、画面からの POST で完了する。メールの検査が GET で開いてもリンクを使い切らない。`Referrer-Policy: no-referrer`
- 店の人のログイン: `state` は短命の Cookie と照合する
- PWA: manifest の `share_target`（GET、`title`・`text`・`url`）→「URLで保存」。URL が `text` に入る端末があるので本文から取り出す。service worker は導入できる最小限で、データはキャッシュしない。iOS は共有の送り先にできず、spec も「なれる端末では」としている
- 管理者: 画面は作らず `wrangler d1 execute` で `users.role` を更新する。値で照合する方式なので、直接の SQL とも安全に並ぶ。手順は docs に書く
- 店の検索: NFKC・小文字・ひらがなに寄せた `name_key` 列に `instr()`。D1 の `LIKE` は長い語で失敗しうる。距離は SQL の三角関数で計算する（試作で動作）

## 5. 決めること

### Manager が決める

| # | 決定 | 推奨 | 理由 |
| --- | --- | --- | --- |
| D1 | UoW の方式 | 読み取り集合の検証（2 節） | 契約を満たし、別々の店の保存が競合しない |
| D2 | 期待される失敗の表し方 | ドメインとポートは `Result`、ユースケースは判別共用体 | spec の結果の種類と 1 対 1 になる |
| D3 | 規約の文書 | P1 で AGENTS.md と docs を spec に合わせる | 後のフェーズが古い規約に従うのを防ぐ |
| D4 | イベント・キュー | 消す | spec にドメインイベントが無い |
| D5 | ID | 生成は UUIDv7、読み込みは空でない文字列 | テストの ID が v4 の形 |
| D6 | migrations | コミットする | 本番へ適用する内容をレビューできる |
| D7 | スコープ外の呼び出しの再試行 | 上限を 20 回にし、尽きたら `SystemError` | spec は回数を決めていない（試作は 1,000 回。20 回は未実測） |
| D8 | 集約の表の形 | JSON 列 + 一意性と検索の副表 | 1 文で読める |
| D9 | 本物の無い外部ポート | 偽物と本物を同じ適合テストで検証し、起動時の設定で選ぶ。本番で偽物を選んだら起動を失敗させる | 認証情報なしで全画面を観測できる |
| D10 | 地図 | MapLibre + 自前の PMTiles | 鍵が要らず、プレビューと同じデータ |
| D11 | プレビュー | SVG を手で組み、resvg-wasm で描く | 実測で成立。satori は要らない |
| D12 | プレビューのキャッシュ | 今の版と一致する URL だけ immutable、ほかは短時間 | 古い版の URL にも今の内容を返す（TC-store-renderStorePreview-05） |
| D13 | ログインリンクの完了 | 画面からの POST | メール検査による消費を防ぐ |
| D14 | 送信の乱用対策 | requestLoginLink・submitReport・startGuest に Workers の rate limit | spec に無いが、公開するとメール爆弾になる |
| D15 | 既定の広さ（handoff） | 半径 1 km。地名・駅の候補も 1 km | 徒歩圏。地図の拡大率と一緒に P2 で見直す |
| D16 | ログアウト後（handoff） | アカウントの「ログインしていない」 | 状態を増やさない |
| D17 | 公開していない店を保存した本人が開いたとき（handoff） | 「見られない」を出し、保存へ戻す | 店の情報を店のページに出さない規則を保つ |
| D18 | `NotSavable`・`Conflict` の画面（handoff） | 理由を示し、読み込み直して元の画面へ | 似た状態の既存フレームを使える |
| D19 | 本人確認が違うという報告の種類（handoff） | 「その他」+ 定型の本文 | 種類を増やすと spec の改訂が要る |
| D20 | claimStore の位置（handoff） | いつも `geocode` | spec の本文どおり |
| D21 | `favored`・`awaitingConfirmation`・`reconsider` の代案（handoff） | 採らず、今の spec の形で作る | 振る舞いは変わらない |
| D22 | 場所の種類とカテゴリー（handoff） | アダプターに対応表。無い種類は null | データ元が決まってから埋める |

### オーナーに聞く（費用・契約・アカウント）

| # | 問い | 推奨 |
| --- | --- | --- |
| O1 | 場所のデータ元。無料の公開データ（位置の誤りあり）か、有償 API の契約か | 公開データで始め、数区で品質を見て決める |
| O2 | Workers 有料（月 5 ドルから）と R2 を使ってよいか。「Cloudflare D1 だけ残す」に R2 が反しないか | 使う。D1 は写真を 1 行に置けない |
| O3 | 公開するドメインと、送信元のメールアドレス | 1 つのドメインを Cloudflare に置く |
| O4 | Meta のアプリ・ビジネス認証・審査を誰の名義で進めるか。Business Discovery に使う wynd のプロアカウント | 早く申請する。審査の期間は【未確認】 |
| O5 | サンドボックスのネットワークで許可するホスト（場所データ、タイル、`graph.facebook.com`） | 本物をつなぐフェーズの前に足す |
| O6 | 地図とデータの出典を画面に出すこと | 出す（ODbL などの条件） |

O1〜O6 が決まらなくても P1〜P9 は進む。止まるのは P10 だけ。

### spec の矛盾・そのまま実現できないもの

| # | 箇所 | 内容 | 扱い |
| --- | --- | --- | --- |
| S1 | TC-ports-ownerIdentityProvider-04 | 個人アカウントが許可してコードを得る前提。Unified Login は個人アカウントをつなげない | 偽物でだけ確かめる |
| S2 | TC-ports-ownerIdentityProvider-11 | プロでないことを示す `error` が文書に無い | 偽物で確かめ、本物は `SignInDenied` になりうると記録 |
| S3 | scenario/owner.md 手順 2、pages/index.md#店の管理 | 「Instagramでログイン」は Facebook の画面になる。1 回の許可で複数の Instagram アカウントが返りうるが、`OwnerSignInResult` は 1 つ | 1 つなら進み、複数なら選ばせるか断る。オーナー確認後に spec を改訂 |
| S4 | domains/store.md#PlaceDirectory と店の保存・地図 | Google を使うと規約違反になる | O1 |
| S5 | TC-ports-placeDirectory-09・-13・-21・-28・-31・-32 | 制限と期限切れは自前のデータでは起きない | 失敗を差し込んで確かめる |
| S6 | domains/index.md#UnitOfWork | スコープ外の 1 回の呼び出しが競合し続けたときの結果が無い | D7 |
| S7 | domains/store.md#PreviewRenderer、TC-ports-previewRenderer-04・-05 | 道路のデータを読めないときの結果が無い。同じ入力でもデータの更新で変わる | 例外にする。版を固定 |
| S8 | TC-ports-imageStorage-07 | 10 MiB の画像は D1 の 1 行に入らない | O2 |
| S9 | TC-ports-linkProfileSource-02・-09 | 個人と無いアカウントは同じ形。Business Discovery のエラーは文書に無い | 本物で確かめるまで未観測 |
| S10 | TC-ports-placeDirectory-01・-10・-14・-22 など | 架空の場所を前提にする | 本物のデータ元でなく、テスト用データを入れた同じアダプターで回す |
| S11 | spec 全体 | 送信・報告・ゲスト作成の回数制限が無い | D14 |

S1〜S3 のほかに、spec の中で互いに矛盾する箇所は見つけていない。631 行を 1 行ずつ照合する調査はしていない。

## 6. フェーズ

各フェーズは 1 エージェント分。画面は `spec/design/index.md` の Figma のフレームを読んで写す。どのフェーズも、対象の行のテストとブラウザの観測で終える。

| # | 終わると使えること | 主な中身 | 依存 |
| --- | --- | --- | --- |
| P1 | 周辺を一覧で見て、店のページを開ける | サンプルの削除、共有カーネル、`Result`、UoW（32 行）、storeRepository と schema、ID の照合、文書の改訂、findStoresNearby・getPublicStore、初期データ | なし |
| P2 | 地図で探し、地名・駅・店名で移れる | MapLibre、`/tiles`、searchDestinations、PlaceDirectory と小さなデータ、カテゴリー、周辺の全状態 | P1 |
| P3 | ゲストで保存し、行った・メモ・訪問履歴を使える | startGuest・resolveViewer、Cookie、bookmark（saveStoreByUrl 以外）、保存・訪問履歴の画面 | P1（周辺の保存は P2） |
| P4 | URL で保存でき、店が自動で埋まる | saveStoreByUrl、店の取り込み、LinkProfileSource、ImageStorage、`/images`、share_target と PWA | P2、P3 |
| P5 | メールのリンクでログインし、ゲストの保存を引き継ぐ | requestLoginLink・completeLogin・logout、Mailer、アカウントの画面、rate limit | P3 |
| P6 | 管理者が店を確認・編集・まとめ、報告を片付ける | report 全部、管理者のユースケース、確認の一覧・店の確認 | P4、P5 |
| P7 | 店の人が本人確認し、情報と写真を直せる | signInOwner・resolveOwner、claimStore ほか、店の管理 | P4、P6 |
| P8 | 店の URL を共有するとプレビュー画像が出る | PreviewRenderer、`/og`、meta タグ | P2、P7（写真） |
| P9 | 自動調査で店が増え、不要な画像とトークンが消える | survey 全部、cleanUpImages・cleanUpAccountTokens、cron、自動調査の画面 | P6、P7 |
| P10 | 本物のサービスで動く | 場所データの取り込み、Email、Meta、Pulumi と wrangler の本番設定、docs、統合検証 | P1〜P9、O1〜O6 |

- 主要シナリオ（周辺 → 店のページ → 保存）は P1〜P3 で通る
- P1 は大きい。割るなら「基盤と UoW」「周辺の一覧と店のページ」の 2 つ。前者だけでは利用者に見える要件が終わらない
- P3 と P2 の後半、P5 と P4 は並べられるが、`schema.ts`・migrations・DI がぶつかる。直列を勧める
- storeRepository は 98 行ある。P1 では使うメソッドの行だけを対象にし、残りは使うフェーズで足す

### 検証コマンド

いまのテンプレートでは次がすべて通る【実測】。

- `pnpm lint`・`pnpm format:check`・`pnpm typecheck`・`pnpm test:unit`（単体 112 件、計 8 秒）
- `pnpm test:integration`（複製で 87 件、18 秒。migrations を生成する）
- `pnpm test:e2e`（複製で 12 件、19 秒）

E2E は `playwright.config.ts` の `use.launchOptions.executablePath` に `/opt/pw-browsers/chromium` を渡す。環境変数があるときだけ使う形にし、CI では既定のままにする。`playwright install` は実行しない。CPU は 4 コアまで。
