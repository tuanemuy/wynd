# registerStore

[usecases/store.md#registerStore](../../usecases/store.md#registerstore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-registerStore-01 | 店名と場所を持つ確認待ちの店 S（`version: 2`）。今は T | `registerStore(admin, S.id, version: 2)` | `Registered`。`StoreRepository.findById(S.id)` は掲載中・レビュー済み・本人確認なしの店で、`publishedAt` は T、`version` は 3 |
| TC-store-registerStore-02 | 店名と場所を持つ登録しないの店 S（`version: 4`） | `registerStore(admin, S.id, version: 4)` | `Registered`。S は掲載中・レビュー済み（シナリオ「登録しないにした店を登録し直せる」） |
| TC-store-registerStore-03 | 店名を持つ住所待ちの店 S（`version: 1`） | `registerStore(admin, S.id, version: 1)` | `MissingFacts`。S は変わらない（`version` は 1） |
| TC-store-registerStore-04 | 本人確認した掲載をやめた店 S（`version: 7`） | `registerStore(admin, S.id, version: 7)` | `NotRegistrable`。S は掲載をやめたのまま |
| TC-store-registerStore-05 | 店名と場所を持つ確認待ちの店 S（`version: 3`） | `registerStore(admin, S.id, version: 2)` | `VersionConflict`。S は確認待ちのまま、`version` は 3 |
| TC-store-registerStore-06 | ID Z の店がない | `registerStore(admin, Z, version: 1)` | `NotFound` |
| TC-store-registerStore-07 | 店 M（`version: 2`）を確認待ちの店 T にまとめた | `registerStore(admin, M.id, version: 2)` | `NotFound`。T は確認待ちのまま（`StoreLocator` の節の、`version` を受け取って書き換えるユースケースの読み方） |
