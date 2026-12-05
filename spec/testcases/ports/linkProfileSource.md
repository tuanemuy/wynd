# LinkProfileSource

定義: [domains/store.md#LinkProfileSource](../../domains/store.md#linkprofilesource)。アダプターとテスト用の偽物の両方が通す。前提条件は取得元（SNS・サイト）の状態で書き、アダプターでは用意した取得元、偽物では設定した状態で組む。リンクは `StoreLink.parse` で作る

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-linkProfileSource-01 | 取得元に Instagram のプロアカウント cafe_a（表示名 "Cafe A"、紹介文 "渋谷のカフェ"、アイコンあり）がある | `fetch(https://instagram.com/cafe_a のリンク)` | ok を返す。`displayName` が "Cafe A"、`bio` が "渋谷のカフェ"、`iconUrl` が null でない、`professional` が `true` |
| TC-ports-linkProfileSource-02 | 取得元に Instagram の個人アカウント person_a（表示名・紹介文・アイコンあり）がある | `fetch(https://instagram.com/person_a のリンク)` | ok を返す。`displayName`・`bio`・`iconUrl` が `null`、`professional` が `false` |
| TC-ports-linkProfileSource-03 | 取得元に Instagram のプロアカウント cafe_b（表示名・紹介文・アイコンを設定していない）がある | `fetch(https://instagram.com/cafe_b のリンク)` | ok を返す。`displayName`・`bio`・`iconUrl` がどれも null、`professional` が `true` |
| TC-ports-linkProfileSource-04 | `tiktok`・`x`・`facebook`・`youtube`・`threads` の各取得元に、事業者として登録したアカウント shop_a がある。サイト https://shop-a.example にページがある | 各リンク（`https://www.tiktok.com/@shop_a`、`https://x.com/shop_a`、`https://facebook.com/shop_a`、`https://youtube.com/@shop_a`、`https://threads.net/@shop_a`、`https://shop-a.example`）で `fetch` | どれも ok で `LinkProfile` を返し、`professional` が `false` |
| TC-ports-linkProfileSource-05 | 取得元に TikTok のアカウント missing_a がないとわかる | `fetch(https://www.tiktok.com/@missing_a のリンク)` | ok で null を返す |
| TC-ports-linkProfileSource-06 | サイト https://gone.example/shop にページがないとわかる | `fetch(https://gone.example/shop のリンク)` | ok で null を返す |
| TC-ports-linkProfileSource-07 | 取得元に届かない | `fetch(https://instagram.com/cafe_a のリンク)` | `SourceUnavailable` を返す |
| TC-ports-linkProfileSource-08 | 取得元が制限で取得を断る | `fetch(https://instagram.com/cafe_a のリンク)` | `SourceUnavailable` を返す |
| TC-ports-linkProfileSource-09 | 取得元に Instagram のアカウント missing_b がないとわかる | `fetch(https://instagram.com/missing_b のリンク)` | ok を返す。`null` ではなく、`displayName`・`bio`・`iconUrl` が `null`、`professional` が `false` の `LinkProfile`（02 の個人アカウントと同じ形） |
