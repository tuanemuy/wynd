# addStoreByUrl

[usecases/store.md#addStoreByUrl](../../usecases/store.md#addstorebyurl)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-addStoreByUrl-01 | リンク `instagram:minato_coffee` を持つ店がない。`LinkProfileSource` は表示名「Minato Coffee」、プロアカウントでないプロフィールを返す。`PlaceDirectory.lookup` は店名「港珈琲」・住所「東京都台東区谷中1-2-3」の場所を返す。`IdGenerator` は N を返す | `addStoreByUrl(admin, url: "https://www.instagram.com/minato_coffee/")` | `Created`（N）。`StoreRepository.findById(N)` は確認待ちの店で、店名「港珈琲」、`links` の先頭の `key` は `instagram:minato_coffee`、`version` は 1 |
| TC-store-addStoreByUrl-02 | リンク `instagram:minato_coffee` を持つ店がない。`PlaceDirectory.lookup` が `null` を返す | `addStoreByUrl(admin, url: "https://instagram.com/minato_coffee")` | `Created`。作った店は住所待ち |
| TC-store-addStoreByUrl-03 | リンク `instagram:minato_coffee` を持つ店がない。`LinkProfileSource` はプロアカウントのプロフィールを返し、`PlaceDirectory.lookup` は場所を返す | `addStoreByUrl(admin, url: "https://instagram.com/minato_coffee")` | `Created`。作った店は確認待ちで、掲載中ではない（`Store.createDraft`。登録の条件を使わない）。作った店の `professional` は `true` |
| TC-store-addStoreByUrl-04 | リンク `instagram:minato_coffee` を持つ掲載中の店 S | `addStoreByUrl(admin, url: "https://www.instagram.com/Minato_Coffee/?igsh=abc")` | `Existing`（S.id）。新しい店を作らない。S は変わらない（`StoreLink.parse`、`StoreIntake.resolve`） |
| TC-store-addStoreByUrl-05 | 店がない | `addStoreByUrl(admin, url: "港珈琲")` | `InvalidUrl`。店を作らない |
| TC-store-addStoreByUrl-06 | リンク `instagram:minato_coffee` を持つ店がない。`LinkProfileSource` はアイコンのURLを持つプロフィールを返し、取り込んだアイコンは K。URLから店の情報を埋めた後、保存する前に、同じリンクを持つ店 B が保存される | `addStoreByUrl(admin, url: "https://instagram.com/minato_coffee")` | `Existing`（B.id）。リンク `instagram:minato_coffee` を持つ店は B だけ。`ImageStorage.read(K)` は画像を返し、`StoreRepository.isImageReferenced(K)` は `false`（F3 の失敗時の扱い。`cleanUpImages` が消す） |
