# findOwnerStore

[usecases/store.md#findOwnerStore](../../usecases/store.md#findownerstore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-findOwnerStore-01 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`）の本人確認（`photoKey` K）を持つ掲載中の店 S（`version: 6`） | `findOwnerStore(X)` | `Owned`。S の全情報、写真のURL `ImageStorage.publicUrl(K)`、店の `version` 6 |
| TC-store-findOwnerStore-02 | リンク `instagram:minato_coffee` を持つ、本人確認していない掲載中の店 S（`version: 2`）。X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`）で本人確認した店はない | `findOwnerStore(X)` | `Claimable`（S.id）。S は本人確認を持たないまま、`version` は 2 |
| TC-store-findOwnerStore-03 | リンク `instagram:minato_coffee` を持つ掲載中の店 S を、店の人 Y（`OwnerIdentity` は `instagram` の `2002`）が本人確認している。X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`） | `findOwnerStore(X)` | `NotClaimable`（S.id）（`Store.isClaimableBy`） |
| TC-store-findOwnerStore-04 | リンク `instagram:minato_coffee` を持つ店がない。X（`handle` は `minato_coffee`）。`LinkProfileSource` はプロアカウントの、表示名「Minato Coffee」・紹介文「谷中の珈琲店」・アイコンのURL を持つプロフィールを返し、取り込んだアイコンは K。`PlaceDirectory.lookup` は店名「港珈琲」・住所「東京都台東区谷中1-2-3」・`categoryHint: "cafe"` の場所を返す | `findOwnerStore(X)` | `Unregistered`。店の ID は `null`、店名「港珈琲」、住所「東京都台東区谷中1-2-3」、カテゴリー `cafe`、アイコンのURL `ImageStorage.publicUrl(K)`、紹介文「谷中の珈琲店」。`StoreRepository.findByLinkKey("instagram:minato_coffee")` は `null` のまま。`StoreRepository.isImageReferenced(K)` は `false`（F3 の失敗時の扱い） |
| TC-store-findOwnerStore-05 | リンク `instagram:minato_coffee` を持つ店がない。X（`handle` は `minato_coffee`）。`LinkProfileSource` はプロアカウントの、表示名「Minato Coffee」のプロフィールを返し、`PlaceDirectory.lookup` は `null` を返す | `findOwnerStore(X)` | `Unregistered`。店の ID は `null`、店名「Minato Coffee」、住所なし、カテゴリー `other`（シナリオ「住所がわからなければ、店の人が住所を入れる」） |
| TC-store-findOwnerStore-07 | リンク `instagram:minato_coffee` を持つ、店名「港珈琲」・`category: "other"`・`profile` が `null` の住所待ちの店 S。X（`handle` は `minato_coffee`）。`LinkProfileSource` はプロアカウントの、表示名「Minato Coffee」・紹介文「谷中の珈琲店」・アイコンのURL を持つプロフィールを返し、取り込んだアイコンは K。`PlaceDirectory.lookup` は店名「港珈琲 谷中店」・住所「東京都台東区谷中1-2-3」・`categoryHint: "cafe"` の場所を返す | `findOwnerStore(X)` | `Unregistered`。店の ID は S.id、店名「港珈琲」、住所「東京都台東区谷中1-2-3」、カテゴリー `cafe`、アイコンのURL `ImageStorage.publicUrl(K)`、紹介文「谷中の珈琲店」（`Store.registrationFacts`）。S は住所待ちのまま |
