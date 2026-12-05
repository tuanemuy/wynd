# rejectStore

[usecases/store.md#rejectStore](../../usecases/store.md#rejectstore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-rejectStore-01 | 店名「港珈琲」と場所 P を持つ確認待ちの店 S（`version: 1`）。今は T | `rejectStore(admin, S.id, version: 1)` | `Rejected`。`StoreRepository.findById(S.id)` は登録しないの店で、`rejectedAt` は T、店名は「港珈琲」、場所は P、`version` は 2 |
| TC-store-rejectStore-02 | 本人確認していない掲載中の店 S（店名「港珈琲」、場所 P、`version: 5`） | `rejectStore(admin, S.id, version: 5)` | `Rejected`。S は登録しないの店で、店名「港珈琲」と場所 P を保つ。`StoreRepository.listListedInBounds` に出ない |
| TC-store-rejectStore-03 | 本人確認した掲載中の店 S（`version: 3`） | `rejectStore(admin, S.id, version: 3)` | `NotRejectable`。S は掲載中・本人確認したまま |
| TC-store-rejectStore-04 | 本人確認を解除した掲載をやめた店 S（`version: 6`） | `rejectStore(admin, S.id, version: 6)` | `NotRejectable`。S は掲載をやめたのまま |
| TC-store-rejectStore-05 | 確認待ちの店 S（`version: 2`） | `rejectStore(admin, S.id, version: 1)` | `VersionConflict`。S は確認待ちのまま |
| TC-store-rejectStore-06 | ID Z の店がない | `rejectStore(admin, Z, version: 1)` | `NotFound` |
