# withdrawStore

[usecases/store.md#withdrawStore](../../usecases/store.md#withdrawstore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-withdrawStore-01 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）の本人確認を持つ掲載中の店 S（`version: 3`） | `withdrawStore(X, S.id, version: 3)` | `Withdrawn`。`StoreRepository.findById(S.id)` は掲載をやめた店で、`wasClosed` は `false`、`version` は 4、本人確認は X のまま |
| TC-store-withdrawStore-02 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）の本人確認を持つ掲載をやめた店 S（`version: 4`） | `withdrawStore(X, S.id, version: 4)` | `NotWithdrawable`。S は変わらない（`version` は 4） |
| TC-store-withdrawStore-03 | 店の人 Y（`OwnerIdentity` は `instagram` の `2002`）の本人確認を持つ掲載中の店 S（`version: 3`）。店の人 X（`OwnerIdentity` は `instagram` の `1001`） | `withdrawStore(X, S.id, version: 3)` | `Forbidden`。S は掲載中のまま（`Store.isHeldBy`） |
| TC-store-withdrawStore-06 | 店の人 X の本人確認を持つ閉店の店 S（`version: 5`） | `withdrawStore(X, S.id, version: 5)` | `Withdrawn`。S は掲載をやめた店で、`wasClosed` は `true` |
