# withdrawStore

[usecases/store.md#withdrawStore](../../usecases/store.md#withdrawstore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-withdrawStore-01 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）が本人確認した掲載中の店 S（`version: 3`）。今は T | `withdrawStore(X, S.id, version: 3)` | `Withdrawn`。`StoreRepository.findById(S.id)` は掲載をやめた店で、`withdrawnAt` は T、X で本人確認したまま、`version` は 4 |
| TC-store-withdrawStore-02 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）が本人確認した掲載をやめた店 S（`version: 4`） | `withdrawStore(X, S.id, version: 4)` | `NotWithdrawable`。S は変わらない（`version` は 4） |
| TC-store-withdrawStore-03 | 店の人 Y（`OwnerIdentity` は `instagram` の `2002`）が本人確認した掲載中の店 S（`version: 3`）。店の人 X（`OwnerIdentity` は `instagram` の `1001`） | `withdrawStore(X, S.id, version: 3)` | `Forbidden`。S は掲載中のまま（`Store.isOwnedBy`） |
| TC-store-withdrawStore-04 | 店の人 X が本人確認した掲載中の店 S（`version: 3`） | `withdrawStore(X, S.id, version: 2)` | `VersionConflict`。S は掲載中のまま |
| TC-store-withdrawStore-05 | ID Z の店がない | `withdrawStore(X, Z, version: 1)` | `NotFound` |
