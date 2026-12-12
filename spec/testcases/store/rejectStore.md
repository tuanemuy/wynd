# rejectStore

[usecases/store.md#rejectStore](../../usecases/store.md#rejectstore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-rejectStore-01 | 店名「港珈琲」と場所 P を持つ確認待ちの店 S（`version: 1`） | `rejectStore(admin, S.id, version: 1)` | `Rejected`。`StoreRepository.findById(S.id)` は登録しないの店で、店名は「港珈琲」、場所は P、`version` は 2 |
| TC-store-rejectStore-02 | 本人確認していない掲載中の店 S（店名「港珈琲」、場所 P、`version: 5`） | `rejectStore(admin, S.id, version: 5)` | `Rejected`。S は登録しないの店で、店名「港珈琲」と場所 P を保つ。`StoreRepository.listListedInBounds` に出ない |
| TC-store-rejectStore-03 | 本人確認を持つ掲載中の店 S（`version: 3`） | `rejectStore(admin, S.id, version: 3)` | `NotRejectable`。S は掲載中のまま（`Store.isAdminRemovable`） |
| TC-store-rejectStore-07 | 登録しないの店 S（`version: 2`） | `rejectStore(admin, S.id, version: 2)` | `NotRejectable`。S は登録しないのまま、`version` は 2 |
| TC-store-rejectStore-08 | 本人確認のない掲載をやめた店 S（`version: 5`） | `rejectStore(admin, S.id, version: 5)` | `NotRejectable`。S は掲載をやめたのまま（`Store.isAdminRemovable`） |
