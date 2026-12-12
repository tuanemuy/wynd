# registerStore

[usecases/store.md#registerStore](../../usecases/store.md#registerstore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-registerStore-01 | 店名と場所を持つ確認待ちの店 S（`version: 2`） | `registerStore(admin, S.id, version: 2, facts: null)` | `Registered`。`StoreRepository.findById(S.id)` は掲載中・レビュー済みの店で、`version` は 3 |
| TC-store-registerStore-02 | 店名と場所を持つ登録しないの店 S（`version: 4`） | `registerStore(admin, S.id, version: 4, facts: null)` | `Registered`。S は掲載中・レビュー済み（シナリオ「登録しないにした店を登録し直せる」） |
| TC-store-registerStore-03 | 店名を持つ住所待ちの店 S（`version: 1`） | `registerStore(admin, S.id, version: 1, facts: null)` | `MissingFacts`。S は変わらない（`version` は 1） |
| TC-store-registerStore-04 | 掲載をやめた店 S（`version: 7`） | `registerStore(admin, S.id, version: 7, facts: null)` | `NotRegistrable`。S は掲載をやめたのまま |
| TC-store-registerStore-07 | 店 M（`version: 2`）を確認待ちの店 T にまとめた | `registerStore(admin, M.id, version: 2, facts: null)` | `NotFound`。T は確認待ちのまま（`StoreLocator` の節の、`version` を受け取って書き換えるユースケースの読み方） |
| TC-store-registerStore-08 | 店名のない住所待ちの店 S（`version: 1`）。`PlaceDirectory.geocode("東京都台東区谷中1-2-3")` は (35.720, 139.766) を返す | `registerStore(admin, S.id, version: 1, facts: { name: "港珈琲", address: "東京都台東区谷中1-2-3", category: "cafe" })` | `Registered`。`StoreRepository.findById(S.id)` は掲載中・レビュー済みの店で、店名「港珈琲」、住所「東京都台東区谷中1-2-3」、位置 (35.720, 139.766)、`category: "cafe"`（シナリオ「住所がわからない店に住所を入れて登録する」） |
